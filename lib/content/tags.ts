/**
 * Cache tags for public content. Readers tag their cached results with these;
 * the admin calls revalidateTag/updateTag with the same values after
 * a write, so published changes appear without a rebuild.
 */
export const contentTags = {
  projects: "projects",
  project: (slug: string) => `project:${slug}`,
  profile: "profile",
  siteSettings: "site-settings",
  skills: "skills",
  education: "education",
  experience: "experience",
  socialLinks: "social-links",
} as const;
