-- Admin portal rules: an admin with two-step sign-in on needs an aal2 session,
-- reorder_rows obeys row-level security, and storage objects that content uses
-- can't be deleted. (05_optional_two_factor covers two-step sign-in being off.)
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
-- Two-step sign-in is on for the admin: a verified authenticator.
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at)
values ('00000000-0000-4000-8000-0000000af001', '00000000-0000-4000-8000-00000000a001',
  'Authenticator app', 'totp', 'verified', now(), now());

insert into public.projects (id, slug, status, title, sort_order)
values
  ('00000000-0000-4000-8000-000000000c01', 'fx-one', 'draft', 'FX One', 0),
  ('00000000-0000-4000-8000-000000000c02', 'fx-two', 'draft', 'FX Two', 1),
  ('00000000-0000-4000-8000-000000000c03', 'fx-three', 'draft', 'FX Three', 2);
insert into public.projects
  (slug, status, title, category, tagline, summary, ownership, problem, architecture, evaluation, limitations, tech_stack)
values
  ('fx-published', 'published', 'Published fixture', 'Test', 'Tagline', 'Summary', 'Solo', 'Problem',
    'Architecture', 'Not formally evaluated yet', 'Limitations', array['SQL']);

-- ---------------------------------------------------------------------------
-- The admin signed in with a password only (aal1): the code is still owed
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-4000-8000-00000000a001", "role": "authenticated", "aal": "aal1"}';

select is(private.is_admin(), false, 'an admin who still owes the code is not treated as an admin');
select results_eq(
  $$ select slug from public.projects where slug like 'fx-%' $$,
  $$ values ('fx-published') $$,
  'aal1: drafts stay hidden'
);
select throws_ok(
  $$ insert into public.projects (slug, title) values ('fx-aal1', 'Inserted at aal1') $$,
  '42501', null, 'aal1: cannot create a project'
);
select lives_ok(
  $$ update public.projects set title = 'Changed at aal1' where slug = 'fx-published' $$,
  'aal1: an update runs but reaches no rows'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('project-media', 'fx-aal1.webp') $$,
  '42501', null, 'aal1: cannot upload'
);
select is(
  public.reorder_rows('projects', array[
    '00000000-0000-4000-8000-000000000c03', '00000000-0000-4000-8000-000000000c02',
    '00000000-0000-4000-8000-000000000c01']::uuid[]),
  0,
  'aal1: reorder_rows changes nothing'
);

reset role;
select is((select title from public.projects where slug = 'fx-published'), 'Published fixture',
  'the aal1 update changed nothing');

-- ---------------------------------------------------------------------------
-- A signed-in non-admin, even with a second factor
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-4000-8000-00000000b002", "role": "authenticated", "aal": "aal2"}';

select is(private.is_admin(), false, 'a second factor does not make a non-admin an admin');
select is(
  public.reorder_rows('projects', array[
    '00000000-0000-4000-8000-000000000c03', '00000000-0000-4000-8000-000000000c02',
    '00000000-0000-4000-8000-000000000c01']::uuid[]),
  0,
  'non-admin: reorder_rows changes nothing'
);

-- ---------------------------------------------------------------------------
-- Anonymous visitor
-- ---------------------------------------------------------------------------
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';

select throws_ok(
  $$ select public.reorder_rows('projects', array['00000000-0000-4000-8000-000000000c01']::uuid[]) $$,
  '42501', null, 'anon cannot call reorder_rows'
);

reset role;
select results_eq(
  $$ select slug from public.projects where slug in ('fx-one', 'fx-two', 'fx-three') order by sort_order $$,
  $$ values ('fx-one'), ('fx-two'), ('fx-three') $$,
  'the order is unchanged after the refused reorders'
);

-- ---------------------------------------------------------------------------
-- The admin, with a second factor (aal2)
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-4000-8000-00000000a001", "role": "authenticated", "aal": "aal2"}';

select is(private.is_admin(), true, 'an admin with a second factor is recognised');
select is(
  public.reorder_rows('projects', array[
    '00000000-0000-4000-8000-000000000c03', '00000000-0000-4000-8000-000000000c02',
    '00000000-0000-4000-8000-000000000c01']::uuid[]),
  2,
  'admin: reorder_rows reports the rows whose position changed'
);
select results_eq(
  $$ select slug from public.projects where slug in ('fx-one', 'fx-two', 'fx-three') order by sort_order $$,
  $$ values ('fx-three'), ('fx-two'), ('fx-one') $$,
  'admin: the new order is saved'
);
select throws_ok(
  $$ select public.reorder_rows('admin_users', array['00000000-0000-4000-8000-00000000a001']::uuid[]) $$,
  '22023', null, 'tables outside the allowlist are refused'
);
select throws_ok(
  $$ select public.reorder_rows('projects', array[]::uuid[]) $$,
  '22023', null, 'an empty list is refused'
);

-- Storage: an object stays while any content row points at it.
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values
       ('project-media', 'fx-cover.webp'), ('project-media', 'fx-gallery.webp'),
       ('project-media', 'fx-unused.webp'), ('site-assets', 'fx-avatar.webp'),
       ('site-assets', 'fx-resume.pdf'), ('site-assets', 'fx-unused.pdf') $$,
  'admin uploads the fixture objects'
);
update public.projects set cover_path = 'fx-cover.webp', cover_alt = 'Cover'
where id = '00000000-0000-4000-8000-000000000c01';
insert into public.project_media (project_id, storage_path, alt_text)
values ('00000000-0000-4000-8000-000000000c02', 'fx-gallery.webp', 'Gallery image');
insert into public.profile (name, headline, avatar_path, avatar_alt, resume_path)
values ('FX Profile', 'FX headline', 'fx-avatar.webp', 'Portrait', 'fx-resume.pdf')
on conflict (id) do update
set avatar_path = excluded.avatar_path, avatar_alt = excluded.avatar_alt, resume_path = excluded.resume_path;

-- The Storage API sets this before deleting rows; plain SQL deletes are blocked otherwise.
set local storage.allow_delete_query to 'true';
select is(private.storage_object_in_use('project-media', 'fx-cover.webp'), true,
  'a project cover is in use');
select is(private.storage_object_in_use('project-media', 'fx-gallery.webp'), true,
  'a gallery item of a draft project is in use');
select is(private.storage_object_in_use('site-assets', 'fx-resume.pdf'), true,
  'the résumé is in use');
select is(private.storage_object_in_use('project-media', 'fx-unused.webp'), false,
  'an unreferenced object is not in use');

delete from storage.objects
where bucket_id in ('project-media', 'site-assets') and name like 'fx-%';
select results_eq(
  $$ select bucket_id || '/' || name from storage.objects where name like 'fx-%' order by 1 $$,
  $$ values ('project-media/fx-cover.webp'), ('project-media/fx-gallery.webp'),
            ('site-assets/fx-avatar.webp'), ('site-assets/fx-resume.pdf') $$,
  'deleting removes only the objects nothing uses'
);

-- Once the content lets go, the object can be deleted.
update public.projects set cover_path = null, cover_alt = null
where id = '00000000-0000-4000-8000-000000000c01';
delete from storage.objects where bucket_id = 'project-media' and name = 'fx-cover.webp';
select is_empty(
  $$ select name from storage.objects where bucket_id = 'project-media' and name = 'fx-cover.webp' $$,
  'a cover can be deleted after it is replaced or removed'
);

reset role;
select is(
  (select count(*)::int from storage.objects where name like 'fx-%'),
  3,
  'three objects remain: the gallery item, the avatar and the résumé'
);
select ok(
  not has_function_privilege('anon', 'public.reorder_rows(text, uuid[])', 'execute'),
  'anon has no execute grant on reorder_rows'
);

select * from finish();
rollback;
