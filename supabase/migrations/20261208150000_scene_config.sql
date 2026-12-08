-- Systems Universe pipelines
--
-- projects.scene_config holds one project's pipeline for the opt-in /universe
-- page (docs/universe.md): its stages, the edges between them and how they are
-- laid out. The admin and the public pages validate the full shape
-- (lib/universe/schema.ts); the database keeps the basics, so even a row edited
-- by hand stays a version 1 object of reasonable size. Null means the project
-- has no 3D architecture and links straight to its case study.
--
-- The column inherits the table's grants and row-level policies: visitors read
-- it only on published projects, and only admins can write it.

alter table public.projects
  add column scene_config jsonb,
  add constraint projects_scene_config_shape check (
    scene_config is null
    or (
      jsonb_typeof(scene_config) = 'object'
      and (scene_config -> 'version') is not distinct from '1'::jsonb
      and jsonb_typeof(scene_config -> 'stages') is not distinct from 'array'
      and jsonb_typeof(scene_config -> 'edges') is not distinct from 'array'
      and octet_length(scene_config::text) <= 32768
    )
  );
