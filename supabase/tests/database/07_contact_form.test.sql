-- Contact form: the only way into the inbox, its rate limits and retention.
-- Runs in one transaction and rolls back; nothing persists.
begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

-- ---------------------------------------------------------------------------
-- Fixtures (as the database owner)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, aud, role)
values
  ('00000000-0000-4000-8000-00000000a001', 'admin@fixture.test', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-00000000b002', 'visitor@fixture.test', 'authenticated', 'authenticated');
insert into public.admin_users (user_id) values ('00000000-0000-4000-8000-00000000a001');

-- Every count below starts from an empty window (also when run against a live project).
delete from private.contact_rate_events;

-- Sender keys look like the route's: 43 base64url characters.
-- a…a, b…b, c…c, d…d and e…e are five different senders.

-- ---------------------------------------------------------------------------
-- Nobody but the secret key can use it
-- ---------------------------------------------------------------------------
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';

select throws_ok(
  $$ select * from public.submit_contact_message('X', 'x@fixture.test', 'Hi', repeat('a', 43)) $$,
  '42501', null, 'anon cannot call the contact insert (only the contact route can)'
);
select throws_ok(
  $$ select * from private.contact_rate_events $$,
  '42501', null, 'anon cannot read the rate-limit events'
);
select throws_ok(
  $$ select private.purge_contact_data() $$,
  '42501', null, 'anon cannot run the retention purge'
);

set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-4000-8000-00000000b002", "role": "authenticated"}';

select throws_ok(
  $$ select * from public.submit_contact_message('X', 'x@fixture.test', 'Hi', repeat('a', 43)) $$,
  '42501', null, 'a signed-in non-admin cannot call the contact insert'
);

set local request.jwt.claims to '{"sub": "00000000-0000-4000-8000-00000000a001", "role": "authenticated", "aal": "aal2"}';

select throws_ok(
  $$ select * from public.submit_contact_message('X', 'x@fixture.test', 'Hi', repeat('a', 43)) $$,
  '42501', null, 'not even the admin can insert into the inbox'
);
select throws_ok(
  $$ select * from private.contact_rate_events $$,
  '42501', null, 'the admin cannot read the rate-limit events'
);

-- ---------------------------------------------------------------------------
-- The contact route (service_role)
-- ---------------------------------------------------------------------------
set local role service_role;
set local request.jwt.claims to '{"role": "service_role"}';

select results_eq(
  $$ select outcome, retry_after
     from public.submit_contact_message('FX Sender', 'fx-one@fixture.test', 'Hello', repeat('a', 43), 'job') $$,
  $$ values ('sent'::text, 0) $$,
  'a valid message is accepted'
);
select throws_ok(
  $$ select * from private.contact_rate_events $$,
  '42501', null, 'the secret key cannot read the sender hashes directly'
);
select throws_ok(
  $$ select private.purge_contact_data() $$,
  '42501', null, 'the secret key cannot run the retention purge'
);
select throws_ok(
  $$ select * from public.submit_contact_message('X', 'x@fixture.test', 'Hi', '203.0.113.7') $$,
  '22023', null, 'a raw address is refused as a sender key'
);
select throws_ok(
  $$ select * from public.submit_contact_message('X', 'x@fixture.test', '', repeat('a', 43)) $$,
  '23514', null, 'the table''s checks still apply (empty message)'
);
select results_eq(
  $$ select outcome, retry_after
     from public.submit_contact_message('FX Sender', 'fx-two@fixture.test', 'Again', repeat('a', 43)) $$,
  $$ values ('sent'::text, 0) $$,
  'a refused attempt does not count: the second message is accepted'
);
select results_eq(
  $$ select outcome, retry_after
     from public.submit_contact_message('FX Sender', 'fx-three@fixture.test', 'Third', repeat('a', 43)) $$,
  $$ values ('sent'::text, 0) $$,
  'the third message in an hour is accepted'
);
select results_eq(
  $$ select outcome, retry_after
     from public.submit_contact_message('FX Sender', 'fx-four@fixture.test', 'Fourth', repeat('a', 43)) $$,
  $$ values ('sender_limit'::text, 3600) $$,
  'the fourth in an hour is refused, with the wait until the first leaves the window'
);
select results_eq(
  $$ select outcome, retry_after
     from public.submit_contact_message('FX Other', 'fx-other@fixture.test', 'Hi', repeat('b', 43)) $$,
  $$ values ('sent'::text, 0) $$,
  'another sender is not affected'
);

reset role;

select results_eq(
  $$ select email, reason, status from public.contact_messages where email like 'fx-%@fixture.test' order by email $$,
  $$ values ('fx-one@fixture.test'::text, 'job'::text, 'unread'::text),
            ('fx-other@fixture.test', null, 'unread'),
            ('fx-three@fixture.test', null, 'unread'),
            ('fx-two@fixture.test', null, 'unread') $$,
  'accepted messages are stored as unread; refused ones are not stored'
);
select results_eq(
  $$ select sender, count(*)::int from private.contact_rate_events group by sender order by sender $$,
  $$ values (repeat('a', 43), 3), (repeat('b', 43), 1) $$,
  'one rate event per accepted message, none for refused ones'
);

-- ---------------------------------------------------------------------------
-- Daily and site-wide limits
-- ---------------------------------------------------------------------------
insert into private.contact_rate_events (sender, created_at)
select repeat('c', 43), now() - make_interval(hours => h)
from unnest(array[23, 20, 15, 10, 5]) as h;
insert into private.contact_rate_events (sender, created_at)
select repeat('d', 43), now() - interval '25 hours'
from generate_series(1, 10);

set local role service_role;
set local request.jwt.claims to '{"role": "service_role"}';

select results_eq(
  $$ select outcome, retry_after
     from public.submit_contact_message('FX Daily', 'fx-daily@fixture.test', 'Hi', repeat('c', 43)) $$,
  $$ values ('sender_limit'::text, 3600) $$,
  'five in a day is the most for one sender, however spread out'
);
select results_eq(
  $$ select outcome, retry_after
     from public.submit_contact_message('FX Older', 'fx-older@fixture.test', 'Hi', repeat('d', 43)) $$,
  $$ values ('sent'::text, 0) $$,
  'events older than a day do not count'
);

reset role;
delete from private.contact_rate_events;
insert into private.contact_rate_events (sender, created_at)
select rpad(md5(i::text), 43, 'x'), now() - interval '30 minutes'
from generate_series(1, 20) as i;

set local role service_role;
set local request.jwt.claims to '{"role": "service_role"}';

select results_eq(
  $$ select outcome, retry_after
     from public.submit_contact_message('FX Site', 'fx-site@fixture.test', 'Hi', repeat('e', 43)) $$,
  $$ values ('site_limit'::text, 1800) $$,
  'twenty in an hour across all senders pauses the form for everyone'
);

reset role;
delete from private.contact_rate_events;
insert into private.contact_rate_events (sender, created_at)
select rpad(md5(i::text), 43, 'x'), now() - interval '2 hours'
from generate_series(1, 60) as i;

set local role service_role;
set local request.jwt.claims to '{"role": "service_role"}';

select results_eq(
  $$ select outcome, retry_after
     from public.submit_contact_message('FX Site', 'fx-site@fixture.test', 'Hi', repeat('e', 43)) $$,
  $$ values ('site_limit'::text, 79200) $$,
  'sixty in a day across all senders pauses the form until the oldest is a day old'
);

reset role;
delete from private.contact_rate_events
where id = (select min(id) from private.contact_rate_events);

set local role service_role;
set local request.jwt.claims to '{"role": "service_role"}';

select results_eq(
  $$ select outcome, retry_after
     from public.submit_contact_message('FX Site', 'fx-site@fixture.test', 'Hi', repeat('e', 43)) $$,
  $$ values ('sent'::text, 0) $$,
  'one below the daily ceiling, a message is accepted'
);

-- ---------------------------------------------------------------------------
-- Retention
-- ---------------------------------------------------------------------------
reset role;
delete from private.contact_rate_events;
insert into public.contact_messages (name, email, message, created_at)
values ('FX Old', 'fx-old@fixture.test', 'Old', now() - interval '12 months 1 day'),
       ('FX Recent', 'fx-recent@fixture.test', 'Recent', now() - interval '11 months');
insert into private.contact_rate_events (sender, created_at)
values (repeat('a', 43), now() - interval '25 hours'),
       (repeat('b', 43), now() - interval '23 hours');

select private.purge_contact_data();

select results_eq(
  $$ select email from public.contact_messages where email in ('fx-old@fixture.test', 'fx-recent@fixture.test') $$,
  $$ values ('fx-recent@fixture.test'::text) $$,
  'the purge deletes messages older than 12 months and keeps newer ones'
);
select results_eq(
  $$ select sender from private.contact_rate_events $$,
  $$ values (repeat('b', 43)) $$,
  'the purge deletes rate events older than a day'
);
select is(
  (select count(*)::int from cron.job
   where jobname = 'purge-contact-data'
     and schedule = '17 * * * *'
     and command = 'select private.purge_contact_data()'
     and active),
  1,
  'the purge is scheduled hourly'
);

select * from finish();
rollback;
