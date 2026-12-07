import { describe, expect, it } from "vitest";
import type { ProjectSummary } from "@/lib/content/types";
import {
  DEFAULT_DIRECTORY_STATE,
  applyDirectory,
  describeResults,
  isFiltered,
  matchesQuery,
  parseDirectoryState,
  serializeDirectoryState,
} from "@/lib/projects/directory";

function project(overrides: Partial<ProjectSummary>): ProjectSummary {
  return {
    id: overrides.slug ?? "id",
    slug: "slug",
    title: "Title",
    category: "",
    tagline: "",
    summary: "",
    featured: false,
    sortOrder: 0,
    techStack: [],
    tags: [],
    capabilityGroups: [],
    cover: null,
    repoUrl: null,
    demoUrl: null,
    evidencePoint: null,
    publishedAt: null,
    ...overrides,
  };
}

// Mirrors the seeded flagships closely enough to test search and filters.
const projects = [
  project({
    slug: "agent-compute-fabric",
    title: "Agent Compute Fabric",
    featured: true,
    sortOrder: 1,
    tags: ["Rust", "Firecracker", "MCP"],
    capabilityGroups: ["agents", "backend"],
    publishedAt: "2026-12-01T00:00:00Z",
  }),
  project({
    slug: "emma",
    title: "EMMA",
    sortOrder: 2,
    category: "Voice AI · Safety",
    tags: ["LangGraph", "LiveKit"],
    capabilityGroups: ["voice", "retrieval", "agents"],
    publishedAt: "2026-12-03T00:00:00Z",
  }),
  project({
    slug: "koyalai",
    title: "KoyalAI",
    sortOrder: 3,
    tagline: "A Hindi, English, and Hinglish voice pipeline",
    capabilityGroups: ["voice", "retrieval", "backend"],
    publishedAt: "2026-12-02T00:00:00Z",
  }),
  project({
    slug: "iris",
    title: "Iris",
    sortOrder: 4,
    techStack: ["FastMCP", "LangGraph"],
    capabilityGroups: ["agents", "backend"],
  }),
];

const slugs = (list: ProjectSummary[]) => list.map((item) => item.slug);

describe("directory URL state", () => {
  it("parses known values and ignores unknown ones", () => {
    expect(parseDirectoryState("?q=mcp&capability=voice&sort=az")).toEqual({
      q: "mcp",
      capability: "voice",
      sort: "az",
    });
    expect(parseDirectoryState("?capability=quantum&sort=random")).toEqual(DEFAULT_DIRECTORY_STATE);
    expect(parseDirectoryState("")).toEqual(DEFAULT_DIRECTORY_STATE);
  });

  it("caps the query length", () => {
    expect(parseDirectoryState(`?q=${"a".repeat(500)}`).q).toHaveLength(100);
  });

  it("serialises without defaults and round-trips", () => {
    expect(serializeDirectoryState(DEFAULT_DIRECTORY_STATE)).toBe("");
    const state = { q: "voice ai", capability: "retrieval" as const, sort: "newest" as const };
    const query = serializeDirectoryState(state);
    expect(query).toBe("?q=voice+ai&capability=retrieval&sort=newest");
    expect(parseDirectoryState(query)).toEqual(state);
  });

  it("keeps a trailing space while the visitor is still typing", () => {
    expect(
      parseDirectoryState(serializeDirectoryState({ ...DEFAULT_DIRECTORY_STATE, q: "voice " })).q,
    ).toBe("voice ");
    expect(serializeDirectoryState({ ...DEFAULT_DIRECTORY_STATE, q: "   " })).toBe("");
  });

  it("knows when a view is filtered", () => {
    expect(isFiltered(DEFAULT_DIRECTORY_STATE)).toBe(false);
    expect(isFiltered({ ...DEFAULT_DIRECTORY_STATE, sort: "az" })).toBe(false);
    expect(isFiltered({ ...DEFAULT_DIRECTORY_STATE, q: "rag" })).toBe(true);
    expect(isFiltered({ ...DEFAULT_DIRECTORY_STATE, capability: "voice" })).toBe(true);
  });
});

describe("directory search and filters", () => {
  it("matches every term across title, tagline, category, tags and stack, ignoring case", () => {
    expect(slugs(applyDirectory(projects, { ...DEFAULT_DIRECTORY_STATE, q: "mcp" }))).toEqual([
      "agent-compute-fabric",
      "iris",
    ]);
    expect(matchesQuery(projects[2]!, "HINGLISH voice")).toBe(true);
    expect(matchesQuery(projects[2]!, "hinglish rust")).toBe(false);
    expect(matchesQuery(projects[1]!, "safety")).toBe(true);
  });

  it("filters by capability", () => {
    expect(
      slugs(applyDirectory(projects, { ...DEFAULT_DIRECTORY_STATE, capability: "voice" })),
    ).toEqual(["emma", "koyalai"]);
  });

  it("combines search and capability", () => {
    const state = { ...DEFAULT_DIRECTORY_STATE, q: "langgraph", capability: "backend" as const };
    expect(slugs(applyDirectory(projects, state))).toEqual(["iris"]);
  });

  it("sorts curated (featured first), newest, and A–Z", () => {
    const shuffled = [projects[3]!, projects[1]!, projects[0]!, projects[2]!];
    expect(slugs(applyDirectory(shuffled, DEFAULT_DIRECTORY_STATE))).toEqual([
      "agent-compute-fabric",
      "emma",
      "koyalai",
      "iris",
    ]);
    expect(slugs(applyDirectory(projects, { ...DEFAULT_DIRECTORY_STATE, sort: "newest" }))).toEqual(
      ["emma", "koyalai", "agent-compute-fabric", "iris"],
    );
    expect(slugs(applyDirectory(projects, { ...DEFAULT_DIRECTORY_STATE, sort: "az" }))).toEqual([
      "agent-compute-fabric",
      "emma",
      "iris",
      "koyalai",
    ]);
  });

  it("does not reorder the input array", () => {
    const input = [...projects].reverse();
    applyDirectory(input, DEFAULT_DIRECTORY_STATE);
    expect(slugs(input)).toEqual(slugs([...projects].reverse()));
  });

  it("describes results for the live region", () => {
    expect(describeResults(5, 5, false)).toBe("5 projects");
    expect(describeResults(1, 1, false)).toBe("1 project");
    expect(describeResults(2, 5, true)).toBe("2 of 5 projects");
    expect(describeResults(0, 5, true)).toBe("No projects match");
  });
});
