import type { SceneConfig } from "@/lib/universe/types";

/**
 * Public content as the pages use it: camelCase, published rows only, storage
 * paths already resolved to URLs. Rows are mapped in lib/content/mappers.ts.
 */

export const CAPABILITY_GROUPS = ["agents", "voice", "retrieval", "backend"] as const;
export type CapabilityGroup = (typeof CAPABILITY_GROUPS)[number];

export const CAPABILITY_LABELS: Record<CapabilityGroup, string> = {
  agents: "Agents",
  voice: "Voice",
  retrieval: "Retrieval",
  backend: "Backend",
};

export type ImageAsset = {
  src: string;
  alt: string;
  /** Intrinsic size when known; otherwise the image fills a fixed-ratio frame. */
  width: number | null;
  height: number | null;
};

export type ProjectMedia = ImageAsset & {
  id: string;
  kind: "image" | "diagram";
  caption: string;
};

/** Everything a project card, the directory, and the constellation need. */
export type ProjectSummary = {
  id: string;
  slug: string;
  title: string;
  category: string;
  tagline: string;
  summary: string;
  featured: boolean;
  sortOrder: number;
  techStack: string[];
  tags: string[];
  capabilityGroups: CapabilityGroup[];
  cover: ImageAsset | null;
  repoUrl: string | null;
  demoUrl: string | null;
  evidencePoint: string | null;
  publishedAt: string | null;
};

export type Project = ProjectSummary & {
  ownership: string;
  problem: string;
  goals: string;
  architecture: string;
  workflow: string;
  decisions: string;
  evaluation: string;
  limitations: string;
  nextSteps: string;
  lessons: string;
  videoUrl: string | null;
  updatedAt: string;
  media: ProjectMedia[];
  /** The project's pipeline for /universe; null when it has no 3D architecture. */
  sceneConfig: SceneConfig | null;
};

/** A project as the Systems Universe needs it: the summary plus its pipeline, if any. */
export type UniverseProject = ProjectSummary & { sceneConfig: SceneConfig | null };

export type Profile = {
  name: string;
  headline: string;
  summary: string;
  bio: string;
  location: string | null;
  contactEmail: string | null;
  avatar: ImageAsset | null;
  interests: string[];
  resumeUrl: string | null;
};

export type SocialLink = {
  label: string;
  url: string;
  iconKey: "github" | "linkedin" | "email" | "x" | "website" | "other";
};

export type Education = {
  id: string;
  institution: string;
  qualification: string;
  field: string | null;
  location: string | null;
  startDate: string | null;
  endDate: string | null;
  details: string;
};

export type Experience = {
  id: string;
  organization: string;
  roleTitle: string;
  employmentType: string;
  location: string | null;
  startDate: string;
  endDate: string | null;
  isCurrent: boolean;
  description: string;
  achievements: string[];
  technologies: string[];
};

export type ProjectRef = { slug: string; title: string };

export type FocusTool = { name: string; context: string; projects: ProjectRef[] };

export type FocusGroup = {
  slug: string;
  name: string;
  description: string;
  tools: FocusTool[];
};
