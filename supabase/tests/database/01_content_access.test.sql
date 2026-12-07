-- Phase 4 acceptance: anonymous, authenticated non-admin, and admin access.
-- Runs in one transaction and rolls back; nothing persists.
begin;
create extension if not exists pgtap with schema extensions;
select plan(42);

-- ---------------------------------------------------------------------------
-- Fixtures (as the database owner)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, aud, role)
values
  ('00000000-0000-4000-8000-00000000a001', 'admin@fixture.test', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-00000000b002', 'visitor@fixture.test', 'authenticated', 'authenticated');
insert into public.admin_users (user_id) values ('00000000-0000-4000-8000-00000000a001');

insert into public.projects
  (slug, status, title, category, tagline, summary, ownership, problem, architecture, evaluation, limitations, tech_stack)
values
  ('fx-published', 'published', 'Published fixture', 'Test', 'Tagline', 'Summary', 'Solo', 'Problem',
    'Architecture', 'Not formally evaluated yet', 'Limitations', array['SQL']);
insert into public.projects (slug, status, title)
values ('fx-draft', 'draft', 'Draft fixture'), ('fx-archived', 'archived', 'Archived fixture');

insert into public.project_media (project_id, storage_path, alt_text, caption)
select id, 'projects/' || slug || '/cover.webp', 'Fixture image', slug || '-media'
from public.projects where slug in ('fx-published', 'fx-draft');

insert into public.education (institution, qualification, is_visible)
values ('FX Visible University', 'B.Tech', true), ('FX Hidden University', 'B.Tech', false);

insert into public.experience (organization, role_title, employment_type, start_date, is_current, status)
values ('FX Org Published', 'Engineer', 'employment', date '2024-01-01', true, 'published'),
       ('FX Org Draft', 'Engineer', 'employment', date '2024-01-01', true, 'draft');

insert into public.skill_categories (slug, name, is_visible)
values ('fx-visible', 'FX Visible', true), ('fx-hidden', 'FX Hidden', false);
insert into public.skills (category_id, name, is_visible)
select c.id, v.name, v.visible
from (values ('fx-visible', 'FX Skill A', true), ('fx-visible', 'FX Skill B', false), ('fx-hidden', 'FX Skill C', true))
  as v (category_slug, name, visible)
join public.skill_categories c on c.slug = v.category_slug;

insert into public.social_links (label, url, is_visible)
values ('FX Visible', 'https://example.com/fx-visible', true), ('FX Hidden', 'https://example.com/fx-hidden', false);

insert into public.contact_messages (name, email, reason, message)
values ('FX Sender', 'sender@fixture.test', 'job', 'Hello from a fixture.');

insert into public.profile (name, headline) values ('FX Profile', 'FX headline')
on conflict (id) do update set name = excluded.name, headline = excluded.headline;

-- ---------------------------------------------------------------------------
-- Anonymous visitor
-- ---------------------------------------------------------------------------
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';

select results_eq(
  $$ select slug from public.projects where slug like 'fx-%' order by slug $$,
  $$ values ('fx-published') $$,
  'anon sees only published projects'
);
select is((select count(*)::int from public.projects where status <> 'published'), 0,
  'anon sees no draft or archived projects at all (including seed drafts)');
select results_eq(
  $$ select caption from public.project_media where caption like 'fx-%' order by caption $$,
  $$ values ('fx-published-media') $$,
  'anon sees media of published projects only'
);
select is((select count(*)::int from public.education where institution like 'FX %'), 1,
  'anon sees visible education only');
select is((select count(*)::int from public.experience where organization like 'FX %'), 1,
  'anon sees published experience only');
select results_eq(
  $$ select name from public.skills where name like 'FX %' order by name $$,
  $$ values ('FX Skill A') $$,
  'anon sees visible skills in visible categories only'
);
select is((select count(*)::int from public.social_links where label like 'FX %'), 1,
  'anon sees visible social links only');
select throws_ok(
  $$ insert into public.projects (slug, title) values ('fx-anon', 'Anon insert') $$,
  '42501', null, 'anon cannot insert projects'
);
select throws_ok(
  $$ update public.projects set title = 'Defaced' where slug = 'fx-published' $$,
  '42501', null, 'anon cannot update projects'
);
select throws_ok(
  $$ delete from public.projects where slug = 'fx-published' $$,
  '42501', null, 'anon cannot delete projects'
);
select throws_ok(
  $$ select * from public.contact_messages $$,
  '42501', null, 'anon cannot read the inbox'
);
select throws_ok(
  $$ insert into public.contact_messages (name, email, message) values ('X', 'x@fixture.test', 'x') $$,
  '42501', null, 'anon cannot write to the inbox (the contact form inserts server-side)'
);
select throws_ok(
  $$ update public.profile set name = 'Defaced' $$,
  '42501', null, 'anon cannot update the profile'
);
select throws_ok(
  $$ select * from public.admin_users $$,
  '42501', null, 'anon cannot read the admin allowlist'
);
select is(private.is_admin(), false, 'anon is not an admin');

-- ---------------------------------------------------------------------------
-- Authenticated, not an admin
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-4000-8000-00000000b002", "role": "authenticated"}';

select results_eq(
  $$ select slug from public.projects where slug like 'fx-%' order by slug $$,
  $$ values ('fx-published') $$,
  'non-admin sees only published projects'
);
select throws_ok(
  $$ insert into public.projects (slug, title) values ('fx-visitor', 'Visitor insert') $$,
  '42501', null, 'non-admin cannot insert projects (RLS)'
);
select lives_ok(
  $$ update public.projects set title = 'Defaced' where slug = 'fx-published' $$,
  'non-admin update is filtered by RLS (no error, no effect)'
);
select lives_ok(
  $$ delete from public.projects where slug = 'fx-published' $$,
  'non-admin delete is filtered by RLS (no error, no effect)'
);
select is_empty($$ select id from public.contact_messages $$, 'non-admin sees no messages');
select throws_ok(
  $$ insert into public.contact_messages (name, email, message) values ('X', 'x@fixture.test', 'x') $$,
  '42501', null, 'non-admin cannot write to the inbox'
);
select throws_ok(
  $$ insert into public.site_settings (key, value_json) values ('hero', '{}') $$,
  '42501', null, 'non-admin cannot insert site settings (RLS)'
);
select lives_ok(
  $$ update public.profile set name = 'Defaced' $$,
  'non-admin profile update is filtered by RLS (no error, no effect)'
);
select throws_ok(
  $$ insert into public.admin_users (user_id) values ('00000000-0000-4000-8000-00000000b002') $$,
  '42501', null, 'non-admin cannot grant themselves admin'
);
select is_empty($$ select user_id from public.admin_users $$, 'non-admin has no admin row');
select is(private.is_admin(), false, 'non-admin is not an admin');

reset role;
select is((select title from public.projects where slug = 'fx-published'), 'Published fixture',
  'non-admin update changed nothing');
select is((select count(*)::int from public.projects where slug = 'fx-published'), 1,
  'non-admin delete removed nothing');
select is((select name from public.profile), 'FX Profile', 'non-admin profile update changed nothing');

-- ---------------------------------------------------------------------------
-- Admin
-- ---------------------------------------------------------------------------
set local role authenticated;
-- An admin session is aal2: signed in with a password AND a second factor.
set local request.jwt.claims to '{"sub": "00000000-0000-4000-8000-00000000a001", "role": "authenticated", "aal": "aal2"}';

select results_eq(
  $$ select slug from public.projects where slug like 'fx-%' order by slug $$,
  $$ values ('fx-archived'), ('fx-draft'), ('fx-published') $$,
  'admin sees drafts and archived projects'
);
select is(private.is_admin(), true, 'admin is recognised');
select lives_ok(
  $$ insert into public.projects (slug, title) values ('fx-admin-new', 'Admin insert') $$,
  'admin can create a draft project'
);
select lives_ok(
  $$ update public.projects set title = 'Draft renamed' where slug = 'fx-draft' $$,
  'admin can edit a project'
);
select results_eq(
  $$ select title from public.projects where slug = 'fx-draft' $$,
  $$ values ('Draft renamed') $$,
  'admin edit is persisted'
);
select lives_ok(
  $$ delete from public.projects where slug = 'fx-archived' $$,
  'admin can delete a project'
);
select results_eq(
  $$ select name from public.contact_messages where name like 'FX %' $$,
  $$ values ('FX Sender') $$,
  'admin can read the inbox'
);
select lives_ok(
  $$ update public.contact_messages set status = 'read' where name = 'FX Sender' $$,
  'admin can mark a message read'
);
select throws_ok(
  $$ update public.contact_messages set message = 'Rewritten' where name = 'FX Sender' $$,
  '42501', null, 'admin cannot rewrite message content (status is the only updatable column)'
);
select throws_ok(
  $$ insert into public.contact_messages (name, email, message) values ('X', 'x@fixture.test', 'x') $$,
  '42501', null, 'no API role can insert into the inbox'
);
select throws_ok(
  $$ insert into public.admin_users (user_id) values ('00000000-0000-4000-8000-00000000b002') $$,
  '42501', null, 'even an admin cannot add admins through the API'
);

reset role;
select ok((select read_at is not null from public.contact_messages where name = 'FX Sender'),
  'marking read stamps read_at');
select is((select count(*)::int from public.projects where slug = 'fx-archived'), 0,
  'admin delete took effect');

select * from finish();
rollback;
