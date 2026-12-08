-- Contact form
--
-- The public form posts to the contact route (app/api/contact/route.ts). The
-- route checks the request and validates the message, then calls
-- public.submit_contact_message() with the secret key. That function is the
-- only way into the inbox: it applies the rate limits and stores the message in
-- one transaction. Only service_role may call it, and no role has an insert
-- policy on contact_messages (docs/security-model.md).
--
-- Rate limits count accepted messages (docs/contact-form.md):
--   one sender   3 an hour, 5 a day
--   whole site   20 an hour, 60 a day: a ceiling for a flood from many addresses
-- A sender is a keyed hash of their IP address, made by the route; the address
-- itself never reaches the database. The hashes are kept apart from the
-- messages, in private.contact_rate_events, for one day.
--
-- Retention: a message is deleted 12 months after it arrives. pg_cron runs
-- private.purge_contact_data() every hour, which also clears expired rate events.

-- ---------------------------------------------------------------------------
-- Rate-limit events (private: no API role can read or write them)
-- ---------------------------------------------------------------------------
create table private.contact_rate_events (
  id bigint generated always as identity primary key,
  -- An HMAC-SHA256 in base64url: never an address.
  sender text not null check (sender ~ '^[A-Za-z0-9_-]{43}$'),
  created_at timestamptz not null default now()
);
comment on table private.contact_rate_events is
  'One row per accepted contact message: a keyed hash of the sender''s IP address and the time. Not linked to the message; deleted after a day.';

create index contact_rate_events_sender_created_idx
  on private.contact_rate_events (sender, created_at);
create index contact_rate_events_created_idx
  on private.contact_rate_events (created_at);

alter table private.contact_rate_events enable row level security;
revoke all on private.contact_rate_events from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- The contact form's insert
-- ---------------------------------------------------------------------------
create function public.submit_contact_message(
  p_name text,
  p_email text,
  p_message text,
  p_sender text,
  p_reason text default null
)
returns table (outcome text, retry_after integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  sender_hourly constant integer := 3;
  sender_daily constant integer := 5;
  site_hourly constant integer := 20;
  site_daily constant integer := 60;
  sender_hour integer;
  sender_day integer;
  site_hour integer;
  site_day integer;
  frees_at timestamptz;
begin
  if p_sender is null or p_sender !~ '^[A-Za-z0-9_-]{43}$' then
    raise exception 'p_sender must be a keyed hash (43 base64url characters)'
      using errcode = '22023';
  end if;

  -- One submission per sender at a time, so parallel requests can't slip past the count.
  perform pg_advisory_xact_lock(hashtextextended('contact_rate:' || p_sender, 0));

  select
    count(*) filter (where e.sender = p_sender and e.created_at > now() - interval '1 hour'),
    count(*) filter (where e.sender = p_sender),
    count(*) filter (where e.created_at > now() - interval '1 hour'),
    count(*)
  into sender_hour, sender_day, site_hour, site_day
  from private.contact_rate_events e
  where e.created_at > now() - interval '1 day';

  -- When a limit is reached, the wait lasts until the oldest event in that
  -- window drops out of it; with both windows full, the longer wait applies.
  if sender_hour >= sender_hourly or sender_day >= sender_daily then
    select greatest(
      case when sender_hour >= sender_hourly then
        min(e.created_at) filter (where e.created_at > now() - interval '1 hour') + interval '1 hour'
      end,
      case when sender_day >= sender_daily then min(e.created_at) + interval '1 day' end
    )
    into frees_at
    from private.contact_rate_events e
    where e.sender = p_sender and e.created_at > now() - interval '1 day';

    return query
      select 'sender_limit'::text, greatest(1, ceil(extract(epoch from frees_at - now()))::integer);
    return;
  end if;

  if site_hour >= site_hourly or site_day >= site_daily then
    select greatest(
      case when site_hour >= site_hourly then
        min(e.created_at) filter (where e.created_at > now() - interval '1 hour') + interval '1 hour'
      end,
      case when site_day >= site_daily then min(e.created_at) + interval '1 day' end
    )
    into frees_at
    from private.contact_rate_events e
    where e.created_at > now() - interval '1 day';

    return query
      select 'site_limit'::text, greatest(1, ceil(extract(epoch from frees_at - now()))::integer);
    return;
  end if;

  -- The table's checks still apply: lengths, the email format, the reason list.
  insert into public.contact_messages (name, email, reason, message)
  values (p_name, p_email, p_reason, p_message);

  insert into private.contact_rate_events (sender) values (p_sender);

  return query select 'sent'::text, 0;
end;
$$;

comment on function public.submit_contact_message(text, text, text, text, text) is
  'The contact form''s only way into the inbox: checks the rate limits, then stores the message as unread. service_role only (the contact route).';

revoke all on function public.submit_contact_message(text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.submit_contact_message(text, text, text, text, text)
  to service_role;

-- ---------------------------------------------------------------------------
-- Retention
-- ---------------------------------------------------------------------------
create function private.purge_contact_data()
returns void
language sql
set search_path = ''
as $$
  delete from private.contact_rate_events where created_at <= now() - interval '1 day';
  delete from public.contact_messages where created_at <= now() - interval '12 months';
$$;

comment on function private.purge_contact_data() is
  'Deletes rate-limit events older than a day and contact messages older than 12 months. Run hourly by pg_cron.';

revoke all on function private.purge_contact_data() from public, anon, authenticated, service_role;

create extension if not exists pg_cron with schema pg_catalog;

-- Runs as the role that schedules it (the migration owner). Scheduling under an
-- existing name replaces that job, so this is safe to run again.
select cron.schedule('purge-contact-data', '17 * * * *', 'select private.purge_contact_data()');
