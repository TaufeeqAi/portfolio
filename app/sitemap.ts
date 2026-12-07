import type { MetadataRoute } from "next";
import { getPublishedProjects } from "@/lib/content/queries";
import { site } from "@/lib/site";

/** Public, indexable routes plus every published case study (IA §6). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const projects = await getPublishedProjects();
  const staticRoutes = ["/", "/projects", "/about", "/resume", "/contact", "/privacy"];
  return [
    ...staticRoutes.map((path) => ({ url: new URL(path, site.url).toString() })),
    ...projects.map((project) => ({
      url: new URL(`/projects/${project.slug}`, site.url).toString(),
    })),
  ];
}
