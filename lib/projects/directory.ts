import { CAPABILITY_GROUPS, type CapabilityGroup, type ProjectSummary } from "@/lib/content/types";

/**
 * State of the /projects directory. It lives in the URL (`?q=mcp&capability=voice&sort=az`)
 * so a filtered view can be shared; these helpers are pure so they can be tested
 * without a browser.
 */

export const SORT_OPTIONS = [
  { value: "curated", label: "Curated" },
  { value: "newest", label: "Newest" },
  { value: "az", label: "A–Z" },
] as const;

export type SortKey = (typeof SORT_OPTIONS)[number]["value"];

export type DirectoryState = {
  q: string;
  capability: CapabilityGroup | null;
  sort: SortKey;
};

export const DEFAULT_DIRECTORY_STATE: DirectoryState = { q: "", capability: null, sort: "curated" };

const MAX_QUERY_LENGTH = 100;

function isSortKey(value: string | null): value is SortKey {
  return SORT_OPTIONS.some((option) => option.value === value);
}

function isCapability(value: string | null): value is CapabilityGroup {
  return value !== null && (CAPABILITY_GROUPS as readonly string[]).includes(value);
}

export function parseDirectoryState(search: string): DirectoryState {
  const params = new URLSearchParams(search);
  const capability = params.get("capability");
  const sort = params.get("sort");
  return {
    q: (params.get("q") ?? "").slice(0, MAX_QUERY_LENGTH),
    capability: isCapability(capability) ? capability : null,
    sort: isSortKey(sort) ? sort : "curated",
  };
}

/**
 * Query string for a state, without defaults: "" for the unfiltered directory.
 * The query is kept as typed (not trimmed): the search box reads its value back
 * from the URL, so trimming would swallow the space between two words.
 */
export function serializeDirectoryState(state: DirectoryState): string {
  const params = new URLSearchParams();
  if (state.q.trim()) params.set("q", state.q.slice(0, MAX_QUERY_LENGTH));
  if (state.capability) params.set("capability", state.capability);
  if (state.sort !== "curated") params.set("sort", state.sort);
  const query = params.toString();
  return query ? `?${query}` : "";
}

export function isFiltered(state: DirectoryState): boolean {
  return state.q.trim() !== "" || state.capability !== null;
}

function normalize(text: string): string {
  return text
    .toLocaleLowerCase("en")
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "");
}

function haystack(project: ProjectSummary): string {
  return normalize(
    [
      project.title,
      project.tagline,
      project.summary,
      project.category,
      ...project.tags,
      ...project.techStack,
    ].join(" \u0000 "),
  );
}

/** Every search term must appear somewhere in the project's searchable text. */
export function matchesQuery(project: ProjectSummary, query: string): boolean {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const text = haystack(project);
  return terms.every((term) => text.includes(term));
}

function byCurated(a: ProjectSummary, b: ProjectSummary): number {
  if (a.featured !== b.featured) return a.featured ? -1 : 1;
  return a.sortOrder - b.sortOrder || a.title.localeCompare(b.title, "en");
}

function byNewest(a: ProjectSummary, b: ProjectSummary): number {
  const timeA = a.publishedAt ? Date.parse(a.publishedAt) : 0;
  const timeB = b.publishedAt ? Date.parse(b.publishedAt) : 0;
  return timeB - timeA || byCurated(a, b);
}

function byTitle(a: ProjectSummary, b: ProjectSummary): number {
  return a.title.localeCompare(b.title, "en", { sensitivity: "base" });
}

export function applyDirectory(
  projects: ProjectSummary[],
  state: DirectoryState,
): ProjectSummary[] {
  const comparator = state.sort === "newest" ? byNewest : state.sort === "az" ? byTitle : byCurated;
  return projects
    .filter(
      (project) =>
        (state.capability === null || project.capabilityGroups.includes(state.capability)) &&
        matchesQuery(project, state.q),
    )
    .sort(comparator);
}

/** "5 projects", "2 of 5 projects", "No projects match" — announced politely. */
export function describeResults(shown: number, total: number, filtered: boolean): string {
  const noun = (count: number) => (count === 1 ? "project" : "projects");
  if (!filtered) return `${total} ${noun(total)}`;
  if (shown === 0) return "No projects match";
  return `${shown} of ${total} ${noun(total)}`;
}
