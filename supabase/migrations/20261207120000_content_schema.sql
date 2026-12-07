-- Phase 4 · Content model
-- Tables, constraints, indexes and triggers. Access control (grants, RLS,
-- policies) lives in the next migration so each concern is reviewable alone.
--
-- Conventions
--   * uuid primary keys, timestamptz everywhere
--   * text + CHECK instead of enum types (easier to evolve)
--   * every free-text column has a length cap (abuse and accident guard)
--   * publication rules are enforced here, not only in the admin UI

-- ---------------------------------------------------------------------------
-- Internal schema: helpers that must never be reachable through the Data API
-- ---------------------------------------------------------------------------
create schema if not exists private;
comment on schema private is 'Internal helpers. Not exposed through the Data API.';
revoke all on schema private from public;

create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin allowlist
-- ---------------------------------------------------------------------------
create table public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'owner' check (role in ('owner')),
  created_at timestamptz not null default now()
);
comment on table public.admin_users is
  'Accounts with CMS access. No API write path: rows are added by the database owner (scripts/grant-admin.mts).';

-- ---------------------------------------------------------------------------
-- Profile (single row)
-- ---------------------------------------------------------------------------
create table public.profile (
  id smallint primary key default 1 check (id = 1),
  name text not null check (char_length(name) between 1 and 120),
  headline text not null check (char_length(headline) between 1 and 200),
  summary text not null default '' check (char_length(summary) <= 2000),
  location text check (char_length(location) <= 120),
  contact_email text check (
    contact_email is null
    or (char_length(contact_email) <= 254 and contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')
  ),
  avatar_path text check (char_length(avatar_path) <= 500),
  avatar_alt text check (char_length(avatar_alt) <= 300),
  resume_path text check (char_length(resume_path) <= 500),
  updated_at timestamptz not null default now(),
  constraint profile_avatar_has_alt check (avatar_path is null or char_length(coalesce(avatar_alt, '')) > 0)
);
comment on table public.profile is 'Single-row portfolio identity (id is always 1).';

-- ---------------------------------------------------------------------------
-- Projects and case studies
-- ---------------------------------------------------------------------------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique
    constraint projects_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  status text not null default 'draft'
    constraint projects_status_values check (status in ('draft', 'published', 'archived')),
  featured boolean not null default false,
  sort_order integer not null default 0,

  title text not null check (char_length(title) between 1 and 120),
  category text not null default '' check (char_length(category) <= 40),
  tagline text not null default '' check (char_length(tagline) <= 200),
  summary text not null default '' check (char_length(summary) <= 2000),
  ownership text not null default '' check (char_length(ownership) <= 500),

  -- Case-study narrative (docs/information-architecture.md §4.2)
  problem text not null default '' check (char_length(problem) <= 20000),
  goals text not null default '' check (char_length(goals) <= 20000),
  architecture text not null default '' check (char_length(architecture) <= 20000),
  workflow text not null default '' check (char_length(workflow) <= 20000),
  decisions text not null default '' check (char_length(decisions) <= 20000),
  evaluation text not null default '' check (char_length(evaluation) <= 20000),
  limitations text not null default '' check (char_length(limitations) <= 20000),
  lessons text not null default '' check (char_length(lessons) <= 20000),

  tech_stack text[] not null default '{}' check (cardinality(tech_stack) <= 30),
  tags text[] not null default '{}' check (cardinality(tags) <= 12),
  capability_groups text[] not null default '{}'
    constraint projects_capability_groups_known check (capability_groups <@ array['agents', 'voice', 'retrieval', 'backend']),

  cover_path text check (char_length(cover_path) <= 500),
  cover_alt text check (char_length(cover_alt) <= 300),
  repo_url text check (repo_url ~ '^https://\S+$' and char_length(repo_url) <= 500),
  demo_url text check (demo_url ~ '^https://\S+$' and char_length(demo_url) <= 500),
  video_url text check (video_url ~ '^https://\S+$' and char_length(video_url) <= 500),
  evidence_point text check (char_length(evidence_point) <= 300),

  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint projects_cover_has_alt check (cover_path is null or char_length(coalesce(cover_alt, '')) > 0),
  -- Publishing contract (plan §6.1): a project cannot go public without its core case study.
  constraint projects_publishable check (
    status <> 'published'
    or (
      published_at is not null
      and char_length(category) > 0
      and char_length(tagline) > 0
      and char_length(summary) > 0
      and char_length(ownership) > 0
      and char_length(problem) > 0
      and char_length(architecture) > 0
      and char_length(evaluation) > 0
      and char_length(limitations) > 0
      and cardinality(tech_stack) > 0
    )
  )
);
comment on column public.projects.evaluation is
  'How the project was tested. Write "Not formally evaluated yet" when true; never unsupported metrics.';

create index projects_status_sort_idx on public.projects (status, sort_order);

create function private.projects_set_published_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- First publication date is kept when a project is later unpublished and republished.
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end;
$$;

create trigger projects_set_published_at
before insert or update of status on public.projects
for each row execute function private.projects_set_published_at();

create table public.project_media (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  storage_path text not null check (char_length(storage_path) between 1 and 500),
  media_type text not null default 'image' check (media_type in ('image', 'diagram')),
  alt_text text not null check (char_length(alt_text) between 1 and 300),
  caption text not null default '' check (char_length(caption) <= 500),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index project_media_project_idx on public.project_media (project_id, sort_order);

-- ---------------------------------------------------------------------------
-- Experience (hidden publicly until genuine entries exist — decision D2)
-- ---------------------------------------------------------------------------
create table public.experience (
  id uuid primary key default gen_random_uuid(),
  organization text not null check (char_length(organization) between 1 and 160),
  role_title text not null check (char_length(role_title) between 1 and 160),
  employment_type text not null
    check (employment_type in ('employment', 'internship', 'contract', 'freelance', 'volunteer', 'other')),
  location text check (char_length(location) <= 120),
  start_date date not null,
  end_date date,
  is_current boolean not null default false,
  description text not null default '' check (char_length(description) <= 5000),
  achievements text[] not null default '{}' check (cardinality(achievements) <= 12),
  technologies text[] not null default '{}' check (cardinality(technologies) <= 30),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint experience_dates_consistent check (
    (is_current and end_date is null)
    or (not is_current and end_date is not null and end_date >= start_date)
  )
);

create index experience_status_sort_idx on public.experience (status, sort_order);

-- ---------------------------------------------------------------------------
-- Education
-- ---------------------------------------------------------------------------
create table public.education (
  id uuid primary key default gen_random_uuid(),
  institution text not null check (char_length(institution) between 1 and 200),
  qualification text not null check (char_length(qualification) between 1 and 200),
  field text check (char_length(field) <= 200),
  location text check (char_length(location) <= 120),
  start_date date,
  end_date date,
  details text not null default '' check (char_length(details) <= 2000),
  is_visible boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint education_dates_consistent check (start_date is null or end_date is null or end_date >= start_date)
);

-- ---------------------------------------------------------------------------
-- Skills, grouped into the four technical-focus categories
-- ---------------------------------------------------------------------------
create table public.skill_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 40),
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  sort_order integer not null default 0,
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.skills (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.skill_categories (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  context text not null default '' check (char_length(context) <= 300),
  sort_order integer not null default 0,
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (category_id, name)
);

create index skills_category_idx on public.skills (category_id, sort_order);

-- Which case studies demonstrate which skill (no proficiency bars — evidence links instead).
create table public.project_skills (
  project_id uuid not null references public.projects (id) on delete cascade,
  skill_id uuid not null references public.skills (id) on delete cascade,
  primary key (project_id, skill_id)
);

create index project_skills_skill_idx on public.project_skills (skill_id);

-- ---------------------------------------------------------------------------
-- Social links and site settings
-- ---------------------------------------------------------------------------
create table public.social_links (
  id uuid primary key default gen_random_uuid(),
  label text not null check (char_length(label) between 1 and 60),
  url text not null check (url ~ '^(https://|mailto:)\S+$' and char_length(url) <= 500),
  icon_key text not null default 'website'
    check (icon_key in ('github', 'linkedin', 'email', 'x', 'website', 'other')),
  sort_order integer not null default 0,
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.site_settings (
  key text primary key check (key in ('navigation', 'sections', 'seo', 'hero', 'contact')),
  value_json jsonb not null default '{}'::jsonb check (jsonb_typeof(value_json) = 'object'),
  updated_at timestamptz not null default now()
);
comment on table public.site_settings is
  'Known keys only. Value shapes are validated by Zod schemas in the app before writes.';

-- ---------------------------------------------------------------------------
-- Contact inbox (private)
-- ---------------------------------------------------------------------------
create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  reason text check (reason in ('job', 'collaboration', 'freelance', 'research', 'other')),
  message text not null check (char_length(message) between 1 and 5000),
  status text not null default 'unread' check (status in ('unread', 'read', 'archived')),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  archived_at timestamptz
);

create index contact_messages_status_created_idx on public.contact_messages (status, created_at desc);

create function private.contact_messages_track_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'read' and new.read_at is null then
      new.read_at := now();
    elsif new.status = 'unread' then
      new.read_at := null;
    end if;

    if new.status = 'archived' then
      new.archived_at := now();
    else
      new.archived_at := null;
    end if;
  end if;
  return new;
end;
$$;

create trigger contact_messages_track_status
before update of status on public.contact_messages
for each row execute function private.contact_messages_track_status();

-- ---------------------------------------------------------------------------
-- updated_at maintenance
-- ---------------------------------------------------------------------------
create trigger profile_set_updated_at before update on public.profile
for each row execute function private.set_updated_at();
create trigger projects_set_updated_at before update on public.projects
for each row execute function private.set_updated_at();
create trigger experience_set_updated_at before update on public.experience
for each row execute function private.set_updated_at();
create trigger education_set_updated_at before update on public.education
for each row execute function private.set_updated_at();
create trigger skill_categories_set_updated_at before update on public.skill_categories
for each row execute function private.set_updated_at();
create trigger skills_set_updated_at before update on public.skills
for each row execute function private.set_updated_at();
create trigger social_links_set_updated_at before update on public.social_links
for each row execute function private.set_updated_at();
create trigger site_settings_set_updated_at before update on public.site_settings
for each row execute function private.set_updated_at();
