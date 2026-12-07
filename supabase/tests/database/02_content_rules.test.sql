-- Phase 4/5 acceptance: content rules enforced by the database itself.
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

-- The singleton profile row may not exist without the seed.
insert into public.profile (name, headline) values ('FX Profile', 'FX headline')
on conflict (id) do nothing;

-- Publishing contract -------------------------------------------------------
select throws_ok(
  $$ insert into public.projects (slug, status, title) values ('fx-incomplete', 'published', 'Incomplete') $$,
  '23514', null, 'a project without its case study cannot be published'
);

insert into public.projects
  (slug, title, category, tagline, summary, ownership, problem, architecture, evaluation, limitations, tech_stack,
   created_at, updated_at)
values
  ('fx-complete', 'Complete', 'Test', 'Tagline', 'Summary', 'Solo', 'Problem', 'Architecture',
   'Not formally evaluated yet', 'Limitations', array['SQL'],
   timestamptz '2001-01-01', timestamptz '2001-01-01');

select lives_ok(
  $$ update public.projects set status = 'published' where slug = 'fx-complete' $$,
  'a complete project can be published'
);
select ok((select published_at is not null from public.projects where slug = 'fx-complete'),
  'publishing stamps published_at');
select ok((select updated_at > timestamptz '2001-01-01' from public.projects where slug = 'fx-complete'),
  'updates refresh updated_at');
select lives_ok(
  $$ update public.projects set status = 'draft' where slug = 'fx-complete' $$,
  'a published project can be unpublished'
);
select ok((select published_at is not null from public.projects where slug = 'fx-complete'),
  'unpublishing keeps the first publication date');

-- Field formats -------------------------------------------------------------
select throws_ok(
  $$ insert into public.projects (slug, title) values ('Bad Slug', 'x') $$,
  '23514', null, 'slugs must be lowercase and URL-safe'
);
select throws_ok(
  $$ insert into public.projects (slug, title) values ('trailing-', 'x') $$,
  '23514', null, 'slugs cannot end with a dash'
);
select throws_ok(
  $$ insert into public.projects (slug, title, repo_url) values ('fx-http', 'x', 'http://example.com') $$,
  '23514', null, 'links must use https'
);
select throws_ok(
  $$ insert into public.projects (slug, title, cover_path) values ('fx-cover', 'x', 'projects/fx/cover.webp') $$,
  '23514', null, 'a cover image requires alt text'
);
select throws_ok(
  $$ insert into public.projects (slug, title, capability_groups) values ('fx-groups', 'x', array['blockchain']) $$,
  '23514', null, 'capability groups are limited to the four technical-focus keys'
);
select throws_ok(
  $$ insert into public.experience (organization, role_title, employment_type, start_date, end_date, is_current)
     values ('FX', 'Engineer', 'employment', date '2024-01-01', date '2024-06-01', true) $$,
  '23514', null, 'a current role cannot have an end date'
);
select throws_ok(
  $$ insert into public.experience (organization, role_title, employment_type, start_date, end_date, is_current)
     values ('FX', 'Engineer', 'employment', date '2024-06-01', date '2024-01-01', false) $$,
  '23514', null, 'an end date cannot precede the start date'
);
select throws_ok(
  $$ insert into public.site_settings (key, value_json) values ('anything', '{}') $$,
  '23514', null, 'only known site-setting keys are accepted'
);
select throws_ok(
  $$ insert into public.profile (id, name, headline) values (2, 'Second', 'Profile') $$,
  '23514', null, 'the profile is a single row'
);
select throws_ok(
  $$ update public.profile set interests = array_fill('x'::text, array[13]) $$,
  '23514', null, 'the interests list is capped at 12'
);
select throws_ok(
  $$ update public.profile set bio = repeat('x', 5001) $$,
  '23514', null, 'the bio is capped at 5000 characters'
);
select throws_ok(
  $$ insert into public.project_media (project_id, storage_path, alt_text, width)
     select id, 'projects/fx/one-side.png', 'Fixture', 800 from public.projects where slug = 'fx-complete' $$,
  '23514', null, 'media width and height are set together or not at all'
);
select lives_ok(
  $$ insert into public.project_media (project_id, storage_path, alt_text, width, height)
     select id, 'projects/fx/sized.png', 'Fixture', 1600, 1000 from public.projects where slug = 'fx-complete' $$,
  'media can record its dimensions'
);
select throws_ok(
  $$ insert into public.contact_messages (name, email, message) values ('X', 'not-an-email', 'Hello') $$,
  '23514', null, 'contact email must look like an email address'
);
select throws_ok(
  $$ insert into public.contact_messages (name, email, message) values ('X', 'x@fixture.test', '') $$,
  '23514', null, 'contact message cannot be empty'
);

-- Inbox status timestamps -----------------------------------------------------
insert into public.contact_messages (name, email, message) values ('FX Status', 'status@fixture.test', 'Hi');
update public.contact_messages set status = 'archived' where name = 'FX Status';
select ok((select archived_at is not null and read_at is null from public.contact_messages where name = 'FX Status'),
  'archiving stamps archived_at');
update public.contact_messages set status = 'read' where name = 'FX Status';
select ok((select archived_at is null and read_at is not null from public.contact_messages where name = 'FX Status'),
  'restoring to read clears archived_at and stamps read_at');
update public.contact_messages set status = 'unread' where name = 'FX Status';
select ok((select read_at is null from public.contact_messages where name = 'FX Status'),
  'marking unread clears read_at');

select * from finish();
rollback;
