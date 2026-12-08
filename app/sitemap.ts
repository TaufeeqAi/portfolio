import type { MetadataRoute } from "next";
import { getPublishedProjects, getSiteSettings } from "@/lib/content/queries";
import { site } from "@/lib/site";

/**
 * Public, indexable routes plus every published case study (IA §6). The
 * Systems Universe is listed only while it is switched on in Settings.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [projects, settings] = await Promise.all([getPublishedProjects(), getSiteSettings()]);
  const staticRoutes = ["/", "/projects", "/about", "/resume", "/contact", "/privacy"];
  if (settings.sections.universe) staticRoutes.push("/universe");
  return [
    ...staticRoutes.map((path) => ({ url: new URL(path, site.url).toString() })),
    ...projects.map((project) => ({
      url: new URL(`/projects/${project.slug}`, site.url).toString(),
    })),
  ];
}
