import type { Tables } from "@/lib/supabase/database.types";
import { publicStorageUrl } from "@/lib/storage";
import { readSceneConfig } from "@/lib/universe/schema";
import {
  CAPABILITY_GROUPS,
  type CapabilityGroup,
  type Education,
  type Experience,
  type FocusGroup,
  type Profile,
  type Project,
  type ProjectMedia,
  type ProjectRef,
  type ProjectSummary,
  type SocialLink,
  type UniverseProject,
} from "./types";

/**
 * Pure row → content mapping. Kept free of I/O so it can be unit-tested and
 * shared by the public pages and the admin preview.
 *
 * Queries name their columns (never `*`): a database that is behind the code,
 * such as a hosted project missing a migration, then fails with PostgREST's
 * "column … does not exist" instead of undefined fields deep in rendering.
 */

export const PROFILE_COLUMNS =
  "name, headline, summary, bio, location, contact_email, avatar_path, avatar_alt, interests, resume_path" as const;

export const EDUCATION_COLUMNS =
  "id, institution, qualification, field, location, start_date, end_date, details" as const;

export const EXPERIENCE_COLUMNS =
  "id, organization, role_title, employment_type, location, start_date, end_date, is_current, description, achievements, technologies" as const;

export const PROJECT_SUMMARY_COLUMNS =
  "id, slug, title, category, tagline, summary, featured, sort_order, tech_stack, tags, capability_groups, cover_path, cover_alt, repo_url, demo_url, evidence_point, published_at" as const;

export const UNIVERSE_COLUMNS = `${PROJECT_SUMMARY_COLUMNS}, scene_config` as const;

export const PROJECT_COLUMNS =
  `${PROJECT_SUMMARY_COLUMNS}, ownership, problem, goals, architecture, workflow, decisions, evaluation, limitations, next_steps, lessons, video_url, updated_at, scene_config, project_media (id, storage_path, media_type, alt_text, caption, width, height, sort_order)` as const;

type ProjectSummaryRow = Pick<
  Tables<"projects">,
  | "id"
  | "slug"
  | "title"
  | "category"
  | "tagline"
  | "summary"
  | "featured"
  | "sort_order"
  | "tech_stack"
  | "tags"
  | "capability_groups"
  | "cover_path"
  | "cover_alt"
  | "repo_url"
  | "demo_url"
  | "evidence_point"
  | "published_at"
>;

type ProjectMediaRow = Pick<
  Tables<"project_media">,
  "id" | "storage_path" | "media_type" | "alt_text" | "caption" | "width" | "height" | "sort_order"
>;

type ProjectRow = ProjectSummaryRow &
  Pick<
    Tables<"projects">,
    | "ownership"
    | "problem"
    | "goals"
    | "architecture"
    | "workflow"
    | "decisions"
    | "evaluation"
    | "limitations"
    | "next_steps"
    | "lessons"
    | "video_url"
    | "updated_at"
    | "scene_config"
  > & { project_media: ProjectMediaRow[] };

function isCapabilityGroup(value: string): value is CapabilityGroup {
  return (CAPABILITY_GROUPS as readonly string[]).includes(value);
}

export function toProjectSummary(row: ProjectSummaryRow, supabaseUrl: string): ProjectSummary {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    category: row.category,
    tagline: row.tagline,
    summary: row.summary,
    featured: row.featured,
    sortOrder: row.sort_order,
    techStack: row.tech_stack,
    tags: row.tags,
    capabilityGroups: row.capability_groups.filter(isCapabilityGroup),
    cover:
      row.cover_path && row.cover_alt
        ? {
            src: publicStorageUrl(supabaseUrl, "project-media", row.cover_path),
            alt: row.cover_alt,
            width: null,
            height: null,
          }
        : null,
    repoUrl: row.repo_url,
    demoUrl: row.demo_url,
    evidencePoint: row.evidence_point,
    publishedAt: row.published_at,
  };
}

export function toProjectMedia(row: ProjectMediaRow, supabaseUrl: string): ProjectMedia {
  return {
    id: row.id,
    kind: row.media_type === "diagram" ? "diagram" : "image",
    src: publicStorageUrl(supabaseUrl, "project-media", row.storage_path),
    alt: row.alt_text,
    caption: row.caption,
    width: row.width,
    height: row.height,
  };
}

export function toProject(row: ProjectRow, supabaseUrl: string): Project {
  const media = [...row.project_media]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((item) => toProjectMedia(item, supabaseUrl));
  return {
    ...toProjectSummary(row, supabaseUrl),
    ownership: row.ownership,
    problem: row.problem,
    goals: row.goals,
    architecture: row.architecture,
    workflow: row.workflow,
    decisions: row.decisions,
    evaluation: row.evaluation,
    limitations: row.limitations,
    nextSteps: row.next_steps,
    lessons: row.lessons,
    videoUrl: row.video_url,
    updatedAt: row.updated_at,
    media,
    sceneConfig: readSceneConfig(row.scene_config),
  };
}

/** An invalid stored config reads as none, so one bad row can't break /universe. */
export function toUniverseProject(
  row: ProjectSummaryRow & Pick<Tables<"projects">, "scene_config">,
  supabaseUrl: string,
): UniverseProject {
  return { ...toProjectSummary(row, supabaseUrl), sceneConfig: readSceneConfig(row.scene_config) };
}

type ProfileRow = Pick<
  Tables<"profile">,
  | "name"
  | "headline"
  | "summary"
  | "bio"
  | "location"
  | "contact_email"
  | "avatar_path"
  | "avatar_alt"
  | "interests"
  | "resume_path"
>;

export function toProfile(row: ProfileRow, supabaseUrl: string): Profile {
  return {
    name: row.name,
    headline: row.headline,
    summary: row.summary,
    bio: row.bio,
    location: row.location,
    contactEmail: row.contact_email,
    avatar:
      row.avatar_path && row.avatar_alt
        ? {
            src: publicStorageUrl(supabaseUrl, "site-assets", row.avatar_path),
            alt: row.avatar_alt,
            width: null,
            height: null,
          }
        : null,
    interests: row.interests,
    resumeUrl: row.resume_path
      ? publicStorageUrl(supabaseUrl, "site-assets", row.resume_path)
      : null,
  };
}

export function toSocialLink(
  row: Pick<Tables<"social_links">, "label" | "url" | "icon_key">,
): SocialLink {
  const known = ["github", "linkedin", "email", "x", "website", "other"] as const;
  const iconKey = (known as readonly string[]).includes(row.icon_key)
    ? (row.icon_key as SocialLink["iconKey"])
    : "other";
  return { label: row.label, url: row.url, iconKey };
}

type EducationRow = Pick<
  Tables<"education">,
  | "id"
  | "institution"
  | "qualification"
  | "field"
  | "location"
  | "start_date"
  | "end_date"
  | "details"
>;

export function toEducation(row: EducationRow): Education {
  return {
    id: row.id,
    institution: row.institution,
    qualification: row.qualification,
    field: row.field,
    location: row.location,
    startDate: row.start_date,
    endDate: row.end_date,
    details: row.details,
  };
}

type ExperienceRow = Pick<
  Tables<"experience">,
  | "id"
  | "organization"
  | "role_title"
  | "employment_type"
  | "location"
  | "start_date"
  | "end_date"
  | "is_current"
  | "description"
  | "achievements"
  | "technologies"
>;

export function toExperience(row: ExperienceRow): Experience {
  return {
    id: row.id,
    organization: row.organization,
    roleTitle: row.role_title,
    employmentType: row.employment_type,
    location: row.location,
    startDate: row.start_date,
    endDate: row.end_date,
    isCurrent: row.is_current,
    description: row.description,
    achievements: row.achievements,
    technologies: row.technologies,
  };
}

type CategoryRow = Pick<Tables<"skill_categories">, "id" | "slug" | "name" | "description">;
type SkillRow = Pick<Tables<"skills">, "id" | "category_id" | "name" | "context">;
type ProjectSkillRow = Pick<Tables<"project_skills">, "project_id" | "skill_id">;

/**
 * Technical-focus groups with each tool linked to the published case studies
 * that demonstrate it. Inputs arrive already ordered; links to projects that
 * aren't in `projects` (drafts) are dropped.
 */
export function buildFocusGroups(
  categories: CategoryRow[],
  skills: SkillRow[],
  links: ProjectSkillRow[],
  projects: (ProjectRef & { id: string; sortOrder: number })[],
): FocusGroup[] {
  const projectsById = new Map(projects.map((project) => [project.id, project]));
  const projectsBySkill = new Map<string, (ProjectRef & { sortOrder: number })[]>();
  for (const link of links) {
    const project = projectsById.get(link.project_id);
    if (!project) continue;
    const list = projectsBySkill.get(link.skill_id) ?? [];
    list.push(project);
    projectsBySkill.set(link.skill_id, list);
  }

  return categories
    .map((category) => ({
      slug: category.slug,
      name: category.name,
      description: category.description,
      tools: skills
        .filter((skill) => skill.category_id === category.id)
        .map((skill) => ({
          name: skill.name,
          context: skill.context,
          projects: (projectsBySkill.get(skill.id) ?? [])
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map(({ slug, title }) => ({ slug, title })),
        })),
    }))
    .filter((group) => group.tools.length > 0);
}
