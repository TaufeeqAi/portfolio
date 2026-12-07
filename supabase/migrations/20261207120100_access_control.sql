-- Phase 4 · Access control
--
-- Model (docs/security-model.md):
--   anon           read published / visible portfolio content only
--   authenticated  same reads; writes succeed only for allowlisted admins (RLS)
--   admin          an authenticated user listed in public.admin_users
--   service_role   server-only; used solely where no user session exists
--                  (the contact form insert in Phase 9)
--
-- Privileges are granted explicitly. This project does not auto-expose new
-- tables, and the default TRUNCATE/REFERENCES/TRIGGER grants are revoked
-- because row-level security never applies to TRUNCATE.

-- ---------------------------------------------------------------------------
-- Admin check
-- ---------------------------------------------------------------------------
create function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
  );
$$;
comment on function private.is_admin() is
  'True when the JWT subject is in admin_users. SECURITY DEFINER so policies can read the allowlist; lives in a schema the Data API does not expose.';

revoke all on all functions in schema private from public, anon, authenticated;
grant usage on schema private to anon, authenticated, service_role;
grant execute on function private.is_admin() to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Row-level security on every table
-- ---------------------------------------------------------------------------
alter table public.admin_users enable row level security;
alter table public.profile enable row level security;
alter table public.projects enable row level security;
alter table public.project_media enable row level security;
alter table public.experience enable row level security;
alter table public.education enable row level security;
alter table public.skill_categories enable row level security;
alter table public.skills enable row level security;
alter table public.project_skills enable row level security;
alter table public.social_links enable row level security;
alter table public.site_settings enable row level security;
alter table public.contact_messages enable row level security;

-- ---------------------------------------------------------------------------
-- Table privileges (least privilege; RLS narrows rows further)
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from public, anon, authenticated;

grant select on
  public.profile, public.projects, public.project_media, public.experience, public.education,
  public.skill_categories, public.skills, public.project_skills, public.social_links, public.site_settings
to anon, authenticated;

grant insert, update, delete on
  public.profile, public.projects, public.project_media, public.experience, public.education,
  public.skill_categories, public.skills, public.project_skills, public.social_links, public.site_settings
to authenticated;

-- A user may check their own admin row; nobody can write the allowlist through the API.
grant select on public.admin_users to authenticated;

-- Inbox: admins read, triage (status only) and delete. No insert through the API.
grant select, delete on public.contact_messages to authenticated;
grant update (status) on public.contact_messages to authenticated;

grant select, insert, update, delete on all tables in schema public to service_role;

-- ---------------------------------------------------------------------------
-- Policies
-- One policy per role/command keeps evaluation cheap and intent obvious.
-- (select private.is_admin()) is wrapped so Postgres evaluates it once per statement.
-- ---------------------------------------------------------------------------

-- admin_users ---------------------------------------------------------------
create policy "Users can see their own admin row"
  on public.admin_users for select to authenticated
  using (user_id = (select auth.uid()));

-- profile -------------------------------------------------------------------
create policy "Profile is public"
  on public.profile for select to anon, authenticated
  using (true);
create policy "Admins insert profile"
  on public.profile for insert to authenticated
  with check ((select private.is_admin()));
create policy "Admins update profile"
  on public.profile for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Admins delete profile"
  on public.profile for delete to authenticated
  using ((select private.is_admin()));

-- projects ------------------------------------------------------------------
create policy "Published projects are public; admins see all"
  on public.projects for select to anon, authenticated
  using (status = 'published' or (select private.is_admin()));
create policy "Admins insert projects"
  on public.projects for insert to authenticated
  with check ((select private.is_admin()));
create policy "Admins update projects"
  on public.projects for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Admins delete projects"
  on public.projects for delete to authenticated
  using ((select private.is_admin()));

-- project_media -------------------------------------------------------------
create policy "Media of published projects is public; admins see all"
  on public.project_media for select to anon, authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_media.project_id and p.status = 'published'
    )
    or (select private.is_admin())
  );
create policy "Admins insert project media"
  on public.project_media for insert to authenticated
  with check ((select private.is_admin()));
create policy "Admins update project media"
  on public.project_media for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Admins delete project media"
  on public.project_media for delete to authenticated
  using ((select private.is_admin()));

-- experience ----------------------------------------------------------------
create policy "Published experience is public; admins see all"
  on public.experience for select to anon, authenticated
  using (status = 'published' or (select private.is_admin()));
create policy "Admins insert experience"
  on public.experience for insert to authenticated
  with check ((select private.is_admin()));
create policy "Admins update experience"
  on public.experience for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Admins delete experience"
  on public.experience for delete to authenticated
  using ((select private.is_admin()));

-- education -----------------------------------------------------------------
create policy "Visible education is public; admins see all"
  on public.education for select to anon, authenticated
  using (is_visible or (select private.is_admin()));
create policy "Admins insert education"
  on public.education for insert to authenticated
  with check ((select private.is_admin()));
create policy "Admins update education"
  on public.education for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Admins delete education"
  on public.education for delete to authenticated
  using ((select private.is_admin()));

-- skill_categories ----------------------------------------------------------
create policy "Visible skill categories are public; admins see all"
  on public.skill_categories for select to anon, authenticated
  using (is_visible or (select private.is_admin()));
create policy "Admins insert skill categories"
  on public.skill_categories for insert to authenticated
  with check ((select private.is_admin()));
create policy "Admins update skill categories"
  on public.skill_categories for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Admins delete skill categories"
  on public.skill_categories for delete to authenticated
  using ((select private.is_admin()));

-- skills --------------------------------------------------------------------
create policy "Visible skills in visible categories are public; admins see all"
  on public.skills for select to anon, authenticated
  using (
    (
      is_visible
      and exists (
        select 1 from public.skill_categories c
        where c.id = skills.category_id and c.is_visible
      )
    )
    or (select private.is_admin())
  );
create policy "Admins insert skills"
  on public.skills for insert to authenticated
  with check ((select private.is_admin()));
create policy "Admins update skills"
  on public.skills for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Admins delete skills"
  on public.skills for delete to authenticated
  using ((select private.is_admin()));

-- project_skills ------------------------------------------------------------
create policy "Skill links of published projects are public; admins see all"
  on public.project_skills for select to anon, authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_skills.project_id and p.status = 'published'
    )
    or (select private.is_admin())
  );
create policy "Admins insert project skills"
  on public.project_skills for insert to authenticated
  with check ((select private.is_admin()));
create policy "Admins update project skills"
  on public.project_skills for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Admins delete project skills"
  on public.project_skills for delete to authenticated
  using ((select private.is_admin()));

-- social_links --------------------------------------------------------------
create policy "Visible social links are public; admins see all"
  on public.social_links for select to anon, authenticated
  using (is_visible or (select private.is_admin()));
create policy "Admins insert social links"
  on public.social_links for insert to authenticated
  with check ((select private.is_admin()));
create policy "Admins update social links"
  on public.social_links for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Admins delete social links"
  on public.social_links for delete to authenticated
  using ((select private.is_admin()));

-- site_settings -------------------------------------------------------------
create policy "Site settings are public"
  on public.site_settings for select to anon, authenticated
  using (true);
create policy "Admins insert site settings"
  on public.site_settings for insert to authenticated
  with check ((select private.is_admin()));
create policy "Admins update site settings"
  on public.site_settings for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Admins delete site settings"
  on public.site_settings for delete to authenticated
  using ((select private.is_admin()));

-- contact_messages (no insert policy: the API cannot write to the inbox) -----
create policy "Admins read messages"
  on public.contact_messages for select to authenticated
  using ((select private.is_admin()));
create policy "Admins update message status"
  on public.contact_messages for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Admins delete messages"
  on public.contact_messages for delete to authenticated
  using ((select private.is_admin()));
