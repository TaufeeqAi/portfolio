-- Structural guards, read from the catalog. The other suites test each rule by
-- behaviour; these catch a future table, function or policy that is added
-- without the protections the rest have (docs/security-model.md §3, §4).
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

select is_empty(
  $$ select n.nspname || '.' || c.relname
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where c.relkind in ('r', 'p') and n.nspname in ('public', 'private') and not c.relrowsecurity $$,
  'every table in public and private has row-level security on'
);

select is_empty(
  $$ select table_schema || '.' || table_name || ': ' || privilege_type
     from information_schema.role_table_grants
     where table_schema in ('public', 'private') and grantee = 'anon' and privilege_type <> 'SELECT' $$,
  'anon is granted nothing but SELECT on any table'
);

select is_empty(
  $$ select table_schema || '.' || table_name || ': ' || privilege_type
     from information_schema.role_table_grants
     where table_schema in ('public', 'private') and grantee = 'PUBLIC' $$,
  'no table privilege is granted to PUBLIC'
);

select is_empty(
  $$ select table_schema || '.' || table_name || ': ' || privilege_type
     from information_schema.role_table_grants
     where table_schema in ('public', 'private') and grantee in ('anon', 'authenticated')
       and privilege_type in ('TRUNCATE', 'REFERENCES', 'TRIGGER') $$,
  'visitors and signed-in users cannot truncate, reference or add triggers'
);

-- A write policy that forgot the admin check would open the table to every signed-in user.
select is_empty(
  $$ select tablename || ': ' || policyname
     from pg_policies
     where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')
       and coalesce(qual, '') || coalesce(with_check, '') not like '%private.is_admin()%' $$,
  'every write policy on a public table requires an admin'
);

select is_empty(
  $$ select tablename || ': ' || policyname
     from pg_policies
     where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL') and 'anon' = any (roles) $$,
  'no write policy applies to anon'
);

select is_empty(
  $$ select n.nspname || '.' || p.proname
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public', 'private')
       and not coalesce(p.proconfig, '{}') @> array['search_path=""'] $$,
  'every function pins an empty search_path'
);

-- Catalog names sort and compare in the "C" collation, so both sides say so.
-- SECURITY DEFINER runs with the owner's rights: each one is deliberate and listed in the docs.
select results_eq(
  $$ select (n.nspname::text || '.' || p.proname::text) collate "C"
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public', 'private') and p.prosecdef order by 1 $$,
  $$ values ('private.is_admin' collate "C"), ('private.storage_object_in_use'), ('public.submit_contact_message') $$,
  'only the three documented functions are SECURITY DEFINER'
);

select results_eq(
  $$ select (n.nspname::text || '.' || p.proname::text) collate "C"
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public', 'private') and has_function_privilege('anon', p.oid, 'execute')
     order by 1 $$,
  $$ values ('private.is_admin' collate "C") $$,
  'anon can execute one function: the admin check the policies call'
);

-- A view runs with its owner's rights unless it says otherwise, which would bypass RLS.
select is_empty(
  $$ select schemaname || '.' || viewname from pg_views where schemaname in ('public', 'private')
     union all
     select schemaname || '.' || matviewname from pg_matviews where schemaname in ('public', 'private') $$,
  'there are no views over the tables'
);

select * from finish();
rollback;
