-- Admin portal support
--
-- 1. Admin rights need a two-factor session. private.is_admin() now also
--    requires the JWT's authenticator assurance level to be aal2, so a stolen
--    password alone (an aal1 session) can't read drafts or change anything,
--    through the app or straight through the API.
-- 2. public.reorder_rows() saves a new order for a list in one statement.
--    It runs with the caller's rights (security invoker), so row-level
--    security decides what it may touch: for anyone but an admin it updates
--    nothing.
-- 3. Storage objects that content still uses can't be deleted. The delete
--    policy checks every column that stores an object path.

-- ---------------------------------------------------------------------------
-- 1. Admin check: allowlisted user AND a session verified with a second factor
-- ---------------------------------------------------------------------------
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2'
    and exists (
      select 1
      from public.admin_users
      where user_id = (select auth.uid())
    );
$$;
comment on function private.is_admin() is
  'True when the JWT subject is in admin_users and the session is aal2 (password plus a verified second factor). SECURITY DEFINER so policies can read the allowlist; lives in a schema the Data API does not expose.';

-- ---------------------------------------------------------------------------
-- 2. Reordering
-- ---------------------------------------------------------------------------
create function public.reorder_rows(target_table text, ordered_ids uuid[])
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  changed integer;
begin
  if target_table is null or target_table not in (
    'projects', 'project_media', 'experience', 'education', 'skill_categories', 'skills', 'social_links'
  ) then
    raise exception 'reorder_rows: % cannot be reordered', coalesce(target_table, 'null')
      using errcode = '22023';
  end if;
  if ordered_ids is null or cardinality(ordered_ids) not between 1 and 500 then
    raise exception 'reorder_rows: expected between 1 and 500 ids' using errcode = '22023';
  end if;

  -- The table name comes from the allowlist above, and %I quotes it.
  execute format(
    'update public.%I as t
        set sort_order = (o.position - 1)::integer
       from unnest($1) with ordinality as o (id, position)
      where t.id = o.id
        and t.sort_order is distinct from (o.position - 1)::integer',
    target_table
  ) using ordered_ids;
  get diagnostics changed = row_count;
  return changed;
end;
$$;
comment on function public.reorder_rows(text, uuid[]) is
  'Sets sort_order to each id''s position in ordered_ids. Runs as the caller, so RLS limits it to admins. Returns the number of rows that changed.';

revoke all on function public.reorder_rows(text, uuid[]) from public, anon, authenticated;
grant execute on function public.reorder_rows(text, uuid[]) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Storage objects in use can't be deleted
-- ---------------------------------------------------------------------------
create function private.storage_object_in_use(bucket text, object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case bucket
    when 'project-media' then
      exists (select 1 from public.projects where cover_path = object_name)
      or exists (select 1 from public.project_media where storage_path = object_name)
    when 'site-assets' then
      exists (
        select 1 from public.profile
        where avatar_path = object_name or resume_path = object_name
      )
    else false
  end;
$$;
comment on function private.storage_object_in_use(text, text) is
  'True when a content row still points at the object. SECURITY DEFINER so the check sees drafts whatever the caller''s rights.';

revoke all on function private.storage_object_in_use(text, text) from public, anon, authenticated;
grant execute on function private.storage_object_in_use(text, text) to authenticated;

drop policy "Admins delete portfolio objects" on storage.objects;
create policy "Admins delete unused portfolio objects"
  on storage.objects for delete to authenticated
  using (
    bucket_id in ('project-media', 'site-assets')
    and (select private.is_admin())
    and not private.storage_object_in_use(bucket_id, name)
  );
