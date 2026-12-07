-- Phase 4 · Storage
--
-- Two public-read buckets. Public objects are served by URL without policies;
-- there is deliberately no anon SELECT policy, so buckets cannot be listed.
-- Only admins can upload, replace, list or delete. Size and MIME limits are
-- enforced by Storage itself; object names are restricted to safe paths.
-- SVG is excluded on purpose (it can carry script).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('project-media', 'project-media', true, 8388608,
    array['image/png', 'image/jpeg', 'image/webp', 'image/avif']),
  ('site-assets', 'site-assets', true, 10485760,
    array['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'application/pdf'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Admins list portfolio objects"
  on storage.objects for select to authenticated
  using (bucket_id in ('project-media', 'site-assets') and (select private.is_admin()));

create policy "Admins upload portfolio objects"
  on storage.objects for insert to authenticated
  with check (
    bucket_id in ('project-media', 'site-assets')
    and (select private.is_admin())
    and name ~ '^[a-z0-9][a-z0-9/_-]*\.(png|jpg|jpeg|webp|avif|pdf)$'
  );

create policy "Admins replace portfolio objects"
  on storage.objects for update to authenticated
  using (bucket_id in ('project-media', 'site-assets') and (select private.is_admin()))
  with check (
    bucket_id in ('project-media', 'site-assets')
    and (select private.is_admin())
    and name ~ '^[a-z0-9][a-z0-9/_-]*\.(png|jpg|jpeg|webp|avif|pdf)$'
  );

create policy "Admins delete portfolio objects"
  on storage.objects for delete to authenticated
  using (bucket_id in ('project-media', 'site-assets') and (select private.is_admin()));
