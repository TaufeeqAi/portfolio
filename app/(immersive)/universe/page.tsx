import type { Metadata } from "next";
import { getSiteSettings, getUniverseProjects } from "@/lib/content/queries";
import { pageMetadata } from "@/lib/seo";
import { universeNodes } from "@/lib/universe/nodes";
import { parseSelection } from "@/lib/universe/selection";
import { ConstellationPoster } from "@/components/home/constellation-poster";
import { UniverseExperience } from "@/components/universe/universe-experience";
import type { UniverseEntry } from "@/components/universe/universe-panel";

const DESCRIPTION =
  "An interactive 3D map of the systems in this portfolio: unfold each one into its documented pipeline and step through it, stage by stage.";

/**
 * Opt-in only (plan §7b.1): reached from explicit links or the URL, never from
 * the primary navigation. Until the universe is switched on in Settings, the
 * page works for anyone with the link but stays out of search results.
 */
export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  return {
    ...pageMetadata({ title: "Systems Universe", description: DESCRIPTION, path: "/universe" }),
    ...(settings.sections.universe ? {} : { robots: { index: false, follow: true } }),
  };
}

/**
 * Rendered whole for every request, with no streamed fallback: the selection
 * in the URL has to be in the first HTML, because a streamed region only
 * appears with JavaScript, and the universe must work without it. The project
 * data itself is cached, so the render is quick.
 */
export const instant = false;

export default async function UniversePage({ searchParams }: PageProps<"/universe">) {
  const [params, projects] = await Promise.all([searchParams, getUniverseProjects()]);
  const initial = parseSelection(
    params,
    projects.map((project) => ({
      slug: project.slug,
      stageIds: project.sceneConfig?.stages.map((stage) => stage.id) ?? null,
    })),
  );
  const nodes = universeNodes(projects);
  const entries: UniverseEntry[] = projects.map((project) => ({
    slug: project.slug,
    title: project.title,
    category: project.category,
    tagline: project.tagline,
    href: `/projects/${project.slug}`,
    config: project.sceneConfig,
  }));
  return (
    <UniverseExperience
      projects={entries}
      nodes={nodes}
      initial={initial}
      poster={<ConstellationPoster nodes={nodes} />}
    />
  );
}
