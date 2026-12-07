-- Phase 5 · Fields the public pages need
--
-- profile.bio and profile.interests feed /about (interests are listed as
-- interests, never as completed research). project_media width/height let a
-- figure reserve its real aspect ratio, so images don't shift the layout.
-- New columns inherit the existing table grants and row-level policies.

alter table public.profile
  add column bio text not null default '' check (char_length(bio) <= 5000),
  add column interests text[] not null default '{}' check (cardinality(interests) <= 12);

alter table public.project_media
  add column width integer check (width between 1 and 10000),
  add column height integer check (height between 1 and 10000),
  add constraint project_media_dimensions_paired check ((width is null) = (height is null));
