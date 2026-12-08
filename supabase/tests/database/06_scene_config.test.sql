-- Systems Universe pipelines: projects.scene_config keeps its basic shape,
-- visitors read it only on published projects, and only an admin changes it.
-- Runs in one transaction and rolls back; nothing persists.
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

select has_column('public', 'projects', 'scene_config', 'projects has a scene_config column');
select col_type_is('public', 'projects', 'scene_config', 'jsonb', 'scene_config is jsonb');
select col_is_null('public', 'projects', 'scene_config', 'scene_config is optional');

-- ---------------------------------------------------------------------------
-- Fixtures (as the database owner). The admin has no authenticator, so a
-- password session (aal1) is enough.
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, aud, role)
values
  ('00000000-0000-4000-8000-00000000a601', 'admin@scene.test', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-00000000b602', 'visitor@scene.test', 'authenticated', 'authenticated');
insert into public.admin_users (user_id) values ('00000000-0000-4000-8000-00000000a601');

insert into public.projects
  (slug, status, title, category, tagline, summary, ownership, problem, architecture, evaluation,
   limitations, tech_stack, scene_config)
values
  ('sc-published', 'published', 'Scene published', 'Test', 'Tagline', 'Summary', 'Solo', 'Problem',
    'Architecture', 'Not formally evaluated yet', 'Limitations', array['SQL'],
    '{"version": 1, "metaphor": "generic", "stages": [{"id": "a"}], "edges": []}'::jsonb);
insert into public.projects (slug, status, title, scene_config)
values ('sc-draft', 'draft', 'Scene draft',
  '{"version": 1, "metaphor": "generic", "stages": [], "edges": []}'::jsonb);

-- ---------------------------------------------------------------------------
-- Shape
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ update public.projects set scene_config = '[]'::jsonb where slug = 'sc-draft' $$,
  '23514', null, 'an array is not a config'
);
select throws_ok(
  $$ update public.projects set scene_config = '{"version": 2, "stages": [], "edges": []}'::jsonb
     where slug = 'sc-draft' $$,
  '23514', null, 'only version 1 is accepted'
);
select throws_ok(
  $$ update public.projects set scene_config = '{"version": 1, "edges": []}'::jsonb
     where slug = 'sc-draft' $$,
  '23514', null, 'stages must be a list'
);
select throws_ok(
  $$ update public.projects
     set scene_config = jsonb_build_object('version', 1, 'stages', '[]'::jsonb, 'edges', '[]'::jsonb,
       'padding', repeat('x', 40000))
     where slug = 'sc-draft' $$,
  '23514', null, 'an oversized config is rejected'
);
select lives_ok(
  $$ update public.projects set scene_config = null where slug = 'sc-draft' $$,
  'null clears a config'
);

-- ---------------------------------------------------------------------------
-- Visitors read published configs only
-- ---------------------------------------------------------------------------
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select results_eq(
  $$ select slug, scene_config -> 'stages' -> 0 ->> 'id' from public.projects where slug like 'sc-%' $$,
  $$ values ('sc-published', 'a') $$,
  'anon reads the published config and never the draft'
);
select throws_ok(
  $$ update public.projects set scene_config = null where slug = 'sc-published' $$,
  '42501', null, 'anon cannot write at all'
);

reset role;
select isnt((select scene_config from public.projects where slug = 'sc-published'), null,
  'anon changed nothing');

-- ---------------------------------------------------------------------------
-- A signed-in non-admin can't change it; an admin can
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-4000-8000-00000000b602", "role": "authenticated", "aal": "aal1"}';
select lives_ok(
  $$ update public.projects set scene_config = null where slug = 'sc-published' $$,
  'non-admin: an update runs but reaches no rows'
);
reset role;
select isnt((select scene_config from public.projects where slug = 'sc-published'), null,
  'the non-admin changed nothing');

set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-4000-8000-00000000a601", "role": "authenticated", "aal": "aal1"}';
select lives_ok(
  $$ update public.projects set scene_config = null where slug = 'sc-published' $$,
  'the admin can clear a config'
);
reset role;
select is((select scene_config from public.projects where slug = 'sc-published'), null,
  'the admin''s change was saved');

select * from finish();
rollback;
