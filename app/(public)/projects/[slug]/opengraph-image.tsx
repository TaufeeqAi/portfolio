import { getProject, getPublishedProjects } from "@/lib/content/queries";
import { OG_SIZE, ogCard } from "@/lib/og";
import { site } from "@/lib/site";

export const alt = `Case study · ${site.name}`;
export const size = OG_SIZE;
export const contentType = "image/png";

/** Prerender a card for every published case study (same params as the page). */
export async function generateStaticParams() {
  const projects = await getPublishedProjects();
  if (projects.length === 0) return [{ slug: "__placeholder__" }];
  return projects.map((project) => ({ slug: project.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const project = await getProject(slug);
  // Unknown or unpublished: a generic card, never draft content.
  if (!project) {
    return ogCard({ eyebrow: "Case study", title: site.name, subtitle: site.role });
  }
  return ogCard({
    eyebrow: project.category || "Case study",
    title: project.title,
    subtitle: project.tagline,
  });
}
