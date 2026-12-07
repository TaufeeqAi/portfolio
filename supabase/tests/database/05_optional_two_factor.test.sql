-- Two-step sign-in is the owner's choice: an admin needs an aal2 session only
-- while the account has a verified authenticator. public.admin_access() reports
-- the same rule to the app. Runs in one transaction and rolls back.
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

-- ---------------------------------------------------------------------------
-- Fixtures (as the database owner)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, aud, role)
values
  -- two-step sign-in on
  ('00000000-0000-4000-8000-00000000a101', 'on@fixture.test', 'authenticated', 'authenticated'),
  -- two-step sign-in off
  ('00000000-0000-4000-8000-00000000a102', 'off@fixture.test', 'authenticated', 'authenticated'),
  -- setup started, never finished
  ('00000000-0000-4000-8000-00000000a103', 'pending@fixture.test', 'authenticated', 'authenticated'),
  -- not an admin, but with an authenticator
  ('00000000-0000-4000-8000-00000000b104', 'visitor@fixture.test', 'authenticated', 'authenticated');
insert into public.admin_users (user_id)
values
  ('00000000-0000-4000-8000-00000000a101'),
  ('00000000-0000-4000-8000-00000000a102'),
  ('00000000-0000-4000-8000-00000000a103');
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at)
values
  ('00000000-0000-4000-8000-0000000af101', '00000000-0000-4000-8000-00000000a101',
    'Authenticator app', 'totp', 'verified', now(), now()),
  ('00000000-0000-4000-8000-0000000af103', '00000000-0000-4000-8000-00000000a103',
    'Authenticator app', 'totp', 'unverified', now(), now()),
  ('00000000-0000-4000-8000-0000000af104', '00000000-0000-4000-8000-00000000b104',
    'Authenticator app', 'totp', 'verified', now(), now());
insert into public.projects (slug, status, title, sort_order)
values ('fx2-draft', 'draft', 'Two-step draft', 7);

-- ---------------------------------------------------------------------------
-- Two-step sign-in on: the password alone isn't enough
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-4000-8000-00000000a101", "role": "authenticated", "aal": "aal1"}';

select is(private.is_admin(), false, 'on: a password-only session is not an admin');
select is(public.admin_access(), 'needs-second-factor', 'on: admin_access says the code is still owed');
select is_empty($$ select 1 from public.projects where slug = 'fx2-draft' $$,
  'on: a password-only session sees no drafts');
select throws_ok(
  $$ insert into public.projects (slug, title) values ('fx2-on-aal1', 'Inserted without the code') $$,
  '42501', null, 'on: a password-only session cannot create content'
);

set local request.jwt.claims to '{"sub": "00000000-0000-4000-8000-00000000a101", "role": "authenticated", "aal": "aal2"}';

select is(private.is_admin(), true, 'on: a session verified with the code is an admin');
select is(public.admin_access(), 'admin', 'on, code entered: admin_access says admin');
select isnt_empty($$ select 1 from public.projects where slug = 'fx2-draft' $$,
  'on, code entered: drafts are visible');

-- ---------------------------------------------------------------------------
-- Two-step sign-in off: the password session is an admin session
-- ---------------------------------------------------------------------------
set local request.jwt.claims to '{"sub": "00000000-0000-4000-8000-00000000a102", "role": "authenticated", "aal": "aal1"}';

select is(private.is_admin(), true, 'off: a password session is an admin');
select is(public.admin_access(), 'admin', 'off: admin_access says admin');
select isnt_empty($$ select 1 from public.projects where slug = 'fx2-draft' $$,
  'off: drafts are visible');
select lives_ok(
  $$ insert into public.projects (slug, title, sort_order)
     values ('fx2-off-created', 'Created with two-step off', 9) $$,
  'off: the admin can create content'
);
select is(
  public.reorder_rows('projects', array[
    (select id from public.projects where slug = 'fx2-off-created'),
    (select id from public.projects where slug = 'fx2-draft')]),
  2,
  'off: the admin can reorder content (both rows move)'
);

-- ---------------------------------------------------------------------------
-- A setup that was started but not finished leaves two-step sign-in off
-- ---------------------------------------------------------------------------
set local request.jwt.claims to '{"sub": "00000000-0000-4000-8000-00000000a103", "role": "authenticated", "aal": "aal1"}';

select is(private.is_admin(), true, 'an unverified authenticator does not turn two-step sign-in on');
select is(public.admin_access(), 'admin', 'an unfinished setup: admin_access says admin');

-- ---------------------------------------------------------------------------
-- An authenticator never makes a non-admin an admin
-- ---------------------------------------------------------------------------
set local request.jwt.claims to '{"sub": "00000000-0000-4000-8000-00000000b104", "role": "authenticated", "aal": "aal2"}';

select is(private.is_admin(), false, 'a non-admin with a verified code is not an admin');
select is(public.admin_access(), 'not-admin', 'a non-admin: admin_access says not-admin');
select is_empty($$ select 1 from public.projects where slug = 'fx2-draft' $$,
  'a non-admin sees no drafts');

set local request.jwt.claims to '{"role": "authenticated"}';
select is(public.admin_access(), 'signed-out', 'no subject: admin_access says signed-out');

-- ---------------------------------------------------------------------------
-- Who may ask, and who may read the factors
-- ---------------------------------------------------------------------------
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select throws_ok($$ select public.admin_access() $$, '42501', null, 'anon cannot call admin_access');

reset role;
select ok(
  not has_function_privilege('anon', 'public.admin_access()', 'execute'),
  'anon has no execute grant on admin_access'
);
select ok(
  has_function_privilege('authenticated', 'public.admin_access()', 'execute'),
  'signed-in users may call admin_access'
);
select ok(
  not has_table_privilege('authenticated', 'auth.mfa_factors', 'select'),
  'signed-in users cannot read authenticator factors directly'
);

select * from finish();
rollback;
