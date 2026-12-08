/**
 * The universe's state lives in its URL (plan §7b.1): `/universe?project=<slug>`
 * opens a project's architecture, `&stage=<id>` focuses one stage. The server
 * reads it for the first render (so links work without JavaScript); after that
 * the page updates it with history.replaceState, so Back leaves the universe
 * instead of replaying every camera move.
 */

export type UniverseSelection = { project: string | null; stage: string | null };

/** What the parser needs to know about each project: its slug and its stage ids (null: no architecture). */
export type SelectableProject = { slug: string; stageIds: string[] | null };

type SearchParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** Unknown slugs, projects without an architecture and unknown stages fall back to the overview. */
export function parseSelection(
  params: SearchParams,
  projects: SelectableProject[],
): UniverseSelection {
  const slug = first(params.project);
  const project = projects.find((item) => item.slug === slug && item.stageIds !== null);
  if (!project) return { project: null, stage: null };
  const stage = first(params.stage);
  return {
    project: project.slug,
    stage: stage && project.stageIds!.includes(stage) ? stage : null,
  };
}

/** The URL for a selection; `base` is the page's own path (the admin's 3D preview has its own). */
export function selectionHref({ project, stage }: UniverseSelection, base = "/universe"): string {
  if (!project) return base;
  const params = new URLSearchParams({ project });
  if (stage) params.set("stage", stage);
  return `${base}?${params.toString()}`;
}
