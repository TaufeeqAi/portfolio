import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { createSupabasePublicClient } from "@/lib/supabase/public";
import { site } from "@/lib/site";
import {
  EDUCATION_COLUMNS,
  EXPERIENCE_COLUMNS,
  PROFILE_COLUMNS,
  PROJECT_COLUMNS,
  PROJECT_SUMMARY_COLUMNS,
  UNIVERSE_COLUMNS,
  buildFocusGroups,
  toEducation,
  toExperience,
  toProfile,
  toProject,
  toProjectSummary,
  toSocialLink,
  toUniverseProject,
} from "./mappers";
import { parseSiteSettings, type SiteSettings } from "./settings";
import { contentTags } from "./tags";
import type {
  Education,
  Experience,
  FocusGroup,
  Profile,
  Project,
  ProjectSummary,
  SocialLink,
  UniverseProject,
} from "./types";

/**
 * Cached readers for public pages. Every query runs as `anon` (no cookies), so
 * row-level security already hides drafts; the explicit status/visibility
 * filters keep that true even if a privileged key were ever used here.
 *
 * Errors throw on purpose: a failed read must fail the build or the
 * revalidation loudly instead of caching an empty site.
 */

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function fail(what: string, message: string): never {
  throw new Error(`Loading ${what} failed: ${message}`);
}

export async function getPublishedProjects(): Promise<ProjectSummary[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(contentTags.projects);

  const { url } = getSupabasePublicEnv();
  const { data, error } = await createSupabasePublicClient()
    .from("projects")
    .select(PROJECT_SUMMARY_COLUMNS)
    .eq("status", "published")
    .order("sort_order")
    .order("title");
  if (error) fail("projects", error.message);
  return data.map((row) => toProjectSummary(row, url));
}

/** Published projects with their Systems Universe pipelines, in the curated order. */
export async function getUniverseProjects(): Promise<UniverseProject[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(contentTags.projects);

  const { url } = getSupabasePublicEnv();
  const { data, error } = await createSupabasePublicClient()
    .from("projects")
    .select(UNIVERSE_COLUMNS)
    .eq("status", "published")
    .order("sort_order")
    .order("title");
  if (error) fail("projects", error.message);
  return data.map((row) => toUniverseProject(row, url));
}

/** One published project with its media, or null when it doesn't exist or isn't public. */
export async function getProject(slug: string): Promise<Project | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(contentTags.projects, contentTags.project(slug));

  if (!SLUG_PATTERN.test(slug) || slug.length > 80) return null;
  const { url } = getSupabasePublicEnv();
  const { data, error } = await createSupabasePublicClient()
    .from("projects")
    .select(PROJECT_COLUMNS)
    .eq("status", "published")
    .eq("slug", slug)
    .maybeSingle();
  if (error) fail(`project "${slug}"`, error.message);
  return data ? toProject(data, url) : null;
}

/** The single profile row; the static identity in lib/site.ts if it hasn't been created yet. */
export async function getProfile(): Promise<Profile> {
  "use cache";
  cacheLife("hours");
  cacheTag(contentTags.profile);

  const { url } = getSupabasePublicEnv();
  const { data, error } = await createSupabasePublicClient()
    .from("profile")
    .select(PROFILE_COLUMNS)
    .eq("id", 1)
    .maybeSingle();
  if (error) fail("profile", error.message);
  if (data) return toProfile(data, url);
  return {
    name: site.name,
    headline: site.role,
    summary: site.description,
    bio: "",
    location: null,
    contactEmail: null,
    avatar: null,
    interests: [],
    resumeUrl: null,
  };
}

export async function getSiteSettings(): Promise<SiteSettings> {
  "use cache";
  cacheLife("hours");
  cacheTag(contentTags.siteSettings);

  const { data, error } = await createSupabasePublicClient()
    .from("site_settings")
    .select("key, value_json");
  if (error) fail("site settings", error.message);
  return parseSiteSettings(data);
}

export async function getSocialLinks(): Promise<SocialLink[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(contentTags.socialLinks);

  const { data, error } = await createSupabasePublicClient()
    .from("social_links")
    .select("label, url, icon_key")
    .eq("is_visible", true)
    .order("sort_order")
    .order("label");
  if (error) fail("social links", error.message);
  return data.map(toSocialLink);
}

export async function getEducation(): Promise<Education[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(contentTags.education);

  const { data, error } = await createSupabasePublicClient()
    .from("education")
    .select(EDUCATION_COLUMNS)
    .eq("is_visible", true)
    .order("sort_order")
    .order("end_date", { ascending: false, nullsFirst: true });
  if (error) fail("education", error.message);
  return data.map(toEducation);
}

export async function getPublishedExperience(): Promise<Experience[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(contentTags.experience);

  const { data, error } = await createSupabasePublicClient()
    .from("experience")
    .select(EXPERIENCE_COLUMNS)
    .eq("status", "published")
    .order("sort_order")
    .order("start_date", { ascending: false });
  if (error) fail("experience", error.message);
  return data.map(toExperience);
}

/** The four technical-focus groups, each tool linked to the case studies that use it. */
export async function getFocusGroups(): Promise<FocusGroup[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(contentTags.skills, contentTags.projects);

  const supabase = createSupabasePublicClient();
  const [categories, skills, links, projects] = await Promise.all([
    supabase
      .from("skill_categories")
      .select("id, slug, name, description")
      .eq("is_visible", true)
      .order("sort_order")
      .order("name"),
    supabase
      .from("skills")
      .select("id, category_id, name, context")
      .eq("is_visible", true)
      .order("sort_order")
      .order("name"),
    supabase.from("project_skills").select("project_id, skill_id"),
    getPublishedProjects(),
  ]);
  if (categories.error) fail("skill categories", categories.error.message);
  if (skills.error) fail("skills", skills.error.message);
  if (links.error) fail("project skills", links.error.message);
  return buildFocusGroups(categories.data, skills.data, links.data, projects);
}
