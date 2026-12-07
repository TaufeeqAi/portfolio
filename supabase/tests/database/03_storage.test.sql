-- Phase 4 acceptance: storage buckets and object policies.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, email, aud, role)
values
  ('00000000-0000-4000-8000-00000000a001', 'admin@fixture.test', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-00000000b002', 'visitor@fixture.test', 'authenticated', 'authenticated');
insert into public.admin_users (user_id) values ('00000000-0000-4000-8000-00000000a001');

select results_eq(
  $$ select id::text, public, file_size_limit::bigint, allowed_mime_types::text[]
     from storage.buckets where id in ('project-media', 'site-assets') order by id $$,
  $$ values
       ('project-media'::text, true, 8388608::bigint,
         array['image/png', 'image/jpeg', 'image/webp', 'image/avif']::text[]),
       ('site-assets'::text, true, 10485760::bigint,
         array['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'application/pdf']::text[]) $$,
  'buckets are public-read with size and MIME limits (no SVG)'
);

-- Anonymous -----------------------------------------------------------------
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('project-media', 'projects/fx/anon.webp') $$,
  '42501', null, 'anon cannot upload'
);
select is_empty(
  $$ select name from storage.objects where bucket_id in ('project-media', 'site-assets') $$,
  'anon cannot list bucket contents'
);

-- Authenticated, not an admin -------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-4000-8000-00000000b002", "role": "authenticated"}';
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('project-media', 'projects/fx/visitor.webp') $$,
  '42501', null, 'non-admin cannot upload'
);
select is_empty(
  $$ select name from storage.objects where bucket_id in ('project-media', 'site-assets') $$,
  'non-admin cannot list bucket contents'
);

-- Admin ---------------------------------------------------------------------
set local role authenticated;
-- An admin session is aal2: signed in with a password AND a second factor.
set local request.jwt.claims to '{"sub": "00000000-0000-4000-8000-00000000a001", "role": "authenticated", "aal": "aal2"}';
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values ('project-media', 'projects/fx/cover.webp') $$,
  'admin can upload to a portfolio bucket'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('project-media', 'Projects/FX/Cover.WEBP') $$,
  '42501', null, 'object names must be lowercase safe paths'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('project-media', 'projects/fx/diagram.svg') $$,
  '42501', null, 'SVG uploads are rejected'
);
select isnt_empty(
  $$ select name from storage.objects where bucket_id = 'project-media' $$,
  'admin can list bucket contents'
);

select * from finish();
rollback;
