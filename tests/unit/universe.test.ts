import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { UniverseProject } from "@/lib/content/types";
import type { DeviceHints } from "@/lib/projects/scene-tier";
import { bezierPoint, layoutPipeline, STAGE_RADIUS } from "@/lib/universe/layout";
import { wrapLabel } from "@/lib/universe/labels";
import { universeNodes } from "@/lib/universe/nodes";
import { parseSceneConfigText, readSceneConfig, sceneConfigSchema } from "@/lib/universe/schema";
import { parseSelection, selectionHref } from "@/lib/universe/selection";
import { staticReasonFor, universeTierFor } from "@/lib/universe/tier";
import type { SceneConfig } from "@/lib/universe/types";

/** EMMA's pipeline exactly as supabase/seed.sql stores it. */
function seededEmmaConfig(): unknown {
  const seed = readFileSync(join(process.cwd(), "supabase", "seed.sql"), "utf8");
  const match = /set scene_config = \$scene\$([\s\S]*?)\$scene\$::jsonb\s+where slug = 'emma'/.exec(
    seed,
  );
  if (!match) throw new Error("EMMA's scene_config is missing from the seed");
  return JSON.parse(match[1]!);
}

const emma = sceneConfigSchema.parse(seededEmmaConfig());

function config(overrides: Partial<SceneConfig> = {}): SceneConfig {
  return {
    version: 1,
    metaphor: "generic",
    stages: [
      { id: "a", label: "A", description: "First.", kind: "input" },
      { id: "b", label: "B", description: "Second.", kind: "process" },
      { id: "c", label: "C", description: "Third.", kind: "output" },
    ],
    edges: [
      { from: "a", to: "b" },
      { from: "b", to: "c" },
    ],
    ...overrides,
  };
}

function errorsFor(value: unknown): string[] {
  const parsed = parseSceneConfigText(JSON.stringify(value));
  return parsed.ok ? [] : parsed.errors;
}

describe("scene_config validation", () => {
  it("accepts the seeded EMMA pipeline", () => {
    expect(emma.stages).toHaveLength(11);
    expect(emma.edges.filter((edge) => edge.variant === "alert")).toEqual([
      { from: "emergency-detector", to: "escalation", variant: "alert" },
    ]);
  });

  it("treats empty text as clearing the architecture, and explains bad JSON", () => {
    expect(parseSceneConfigText("  ")).toEqual({ ok: true, config: null });
    const parsed = parseSceneConfigText("{ version: 1 }");
    expect(parsed.ok).toBe(false);
    expect(!parsed.ok && parsed.errors[0]).toMatch(/^This isn't valid JSON/);
  });

  it("rejects duplicate ids, unknown stages, self-loops and repeated edges, numbered for people", () => {
    const base = config();
    expect(
      errorsFor({
        ...base,
        stages: [...base.stages, { id: "b", label: "B2", description: "Again.", kind: "tool" }],
      }),
    ).toContain("Stage 4 · id: Another stage already uses the id “b”.");
    expect(errorsFor({ ...base, edges: [...base.edges, { from: "b", to: "zz" }] })).toContain(
      "Edge 3 · to: No stage has the id “zz”.",
    );
    expect(errorsFor({ ...base, edges: [...base.edges, { from: "c", to: "c" }] })).toContain(
      "Edge 3: An edge can't connect a stage to itself.",
    );
    expect(errorsFor({ ...base, edges: [...base.edges, { from: "a", to: "b" }] })).toContain(
      "Edge 3: This edge is listed twice.",
    );
  });

  it("rejects loops and stages left unconnected", () => {
    expect(
      errorsFor(config({ edges: [...config().edges, { from: "c", to: "a" }] })).join(),
    ).toMatch(/form a loop/);
    const stranded = config({ edges: [{ from: "a", to: "b" }] });
    expect(errorsFor(stranded)).toContain("Stage 3: Connect “c” to the pipeline with an edge.");
  });

  it("rejects unknown fields and wrong values instead of ignoring them", () => {
    expect(errorsFor({ ...config(), colour: "red" }).join()).toMatch(/colour/);
    expect(errorsFor({ ...config(), version: 2 })).toContain("version: Set version to 1.");
    expect(
      errorsFor(
        config({
          stages: config().stages.map((stage) => ({ ...stage, id: stage.id.toUpperCase() })),
        }),
      ).join(),
    ).toMatch(/lowercase letters/);
  });

  it("refuses metrics that don't trace to a publishable claim (D9)", () => {
    const base = config();
    const withMetric = {
      ...base,
      stages: [
        { ...base.stages[0]!, metric: { label: "Latency", value: "80 ms", claimId: "emma-09" } },
        ...base.stages.slice(1),
      ],
    };
    expect(errorsFor(withMetric).join()).toMatch(/publishable in the claims ledger/);
  });

  it("reads stored values defensively", () => {
    expect(readSceneConfig(null)).toBeNull();
    expect(readSceneConfig({ version: 1, stages: [] })).toBeNull();
    expect(readSceneConfig(seededEmmaConfig())?.stages).toHaveLength(11);
  });
});

describe("pipeline layout", () => {
  it("wraps EMMA into two lines and lifts the alert branch outward", () => {
    const layout = layoutPipeline(emma, "landscape");
    const byId = new Map(layout.stages.map((stage) => [stage.id, stage]));
    expect(layout.stages.filter((stage) => stage.line === 0).map((stage) => stage.id)).toEqual([
      "caller-audio",
      "voice-activity",
      "speech-to-text",
      "emergency-detector",
      "escalation",
      "retrieval",
    ]);
    const escalation = byId.get("escalation")!;
    const retrieval = byId.get("retrieval")!;
    expect(escalation.onMainPath).toBe(false);
    expect(escalation.lane).toBe(1);
    expect(escalation.labelSide).toBe("above");
    expect(escalation.position.y).toBeGreaterThan(retrieval.position.y);
    // The second line runs back the other way, below the first.
    const rerank = byId.get("rerank")!;
    const reply = byId.get("spoken-reply")!;
    expect(rerank.position.y).toBeLessThan(retrieval.position.y);
    expect(rerank.position.x).toBeCloseTo(retrieval.position.x);
    expect(reply.position.x).toBeLessThan(rerank.position.x);
  });

  it("centres the stages and keeps modules apart", () => {
    const layout = layoutPipeline(emma, "landscape");
    const { minX, maxX, minY, maxY } = layout.bounds;
    expect(minX + maxX).toBeCloseTo(0);
    expect(minY + maxY).toBeCloseTo(0);
    for (const a of layout.stages) {
      for (const b of layout.stages) {
        if (a === b) continue;
        const distance = Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y);
        expect(distance).toBeGreaterThan(STAGE_RADIUS * 2.5);
      }
    }
  });

  it("turns the flow down the screen in portrait", () => {
    const landscape = layoutPipeline(emma, "landscape");
    const portrait = layoutPipeline(emma, "portrait");
    const height = (layout: typeof portrait) => layout.bounds.maxY - layout.bounds.minY;
    const width = (layout: typeof portrait) => layout.bounds.maxX - layout.bounds.minX;
    expect(width(landscape)).toBeGreaterThan(height(landscape));
    expect(height(portrait)).toBeGreaterThan(width(portrait));
    const first = portrait.stages[0]!;
    const second = portrait.stages[1]!;
    expect(second.position.y).toBeLessThan(first.position.y);
  });

  it("gives every path from a source to a sink a packet route", () => {
    const layout = layoutPipeline(emma);
    expect(layout.routes).toHaveLength(2);
    const alert = layout.routes.find((route) => route.alert)!;
    const main = layout.routes.find((route) => !route.alert)!;
    expect(alert.edges.map((index) => emma.edges[index]!.to).at(-1)).toBe("escalation");
    expect(main.edges).toHaveLength(9);
  });

  it("draws edges that start and end on their stages, with handles along the flow", () => {
    const layout = layoutPipeline(emma);
    for (const edge of layout.edges) {
      const from = layout.stages[edge.from]!.position;
      const to = layout.stages[edge.to]!.position;
      expect(bezierPoint(edge.points, 0)).toEqual(from);
      const end = bezierPoint(edge.points, 1);
      expect(end.x).toBeCloseTo(to.x);
      expect(end.y).toBeCloseTo(to.y);
    }
    // The wrap from the end of line one to the start of line two bows outward.
    const wrap = layout.edges.find((edge) => emma.edges[edge.index]!.to === "rerank")!;
    expect(wrap.points[1].x).toBeGreaterThan(wrap.points[0].x);
    expect(wrap.points[2].x).toBeGreaterThan(wrap.points[3].x);
  });

  it("fans parallel stages out on both sides of the main path", () => {
    const tools = ["discord", "telegram", "finance", "web", "rag"];
    const fan = config({
      layout: "fan-out",
      stages: [
        { id: "request", label: "Request", description: "In.", kind: "input" },
        { id: "hub", label: "Hub", description: "Routes.", kind: "process" },
        ...tools.map((id) => ({ id, label: id, description: "Tool.", kind: "tool" as const })),
        { id: "answer", label: "Answer", description: "Out.", kind: "output" },
      ],
      edges: [
        { from: "request", to: "hub" },
        ...tools.flatMap((id) => [
          { from: "hub", to: id },
          { from: id, to: "answer" },
        ]),
      ],
    });
    const layout = layoutPipeline(sceneConfigSchema.parse(fan));
    const lanes = layout.stages
      .filter((stage) => tools.includes(stage.id))
      .map((stage) => stage.lane);
    expect([...lanes].sort((a, b) => a - b)).toEqual([-2, -1, 0, 1, 2]);
    expect(new Set(layout.stages.map((stage) => stage.line))).toEqual(new Set([0]));
    expect(layout.routes).toHaveLength(5);
  });

  it("is deterministic", () => {
    expect(layoutPipeline(emma)).toEqual(layoutPipeline(emma));
  });
});

describe("universe selection in the URL", () => {
  const projects = [
    { slug: "emma", stageIds: emma.stages.map((stage) => stage.id) },
    { slug: "iris", stageIds: null },
  ];

  it("opens a project with an architecture, and a stage inside it", () => {
    expect(parseSelection({ project: "emma", stage: "rerank" }, projects)).toEqual({
      project: "emma",
      stage: "rerank",
    });
    expect(parseSelection({ project: ["emma", "iris"] }, projects)).toEqual({
      project: "emma",
      stage: null,
    });
  });

  it("falls back to the overview for anything else", () => {
    expect(parseSelection({ project: "iris" }, projects)).toEqual({ project: null, stage: null });
    expect(parseSelection({ project: "nope", stage: "rerank" }, projects)).toEqual({
      project: null,
      stage: null,
    });
    expect(parseSelection({ project: "emma", stage: "nope" }, projects)).toEqual({
      project: "emma",
      stage: null,
    });
  });

  it("writes the same URLs back", () => {
    expect(selectionHref({ project: null, stage: null })).toBe("/universe");
    expect(selectionHref({ project: "emma", stage: null })).toBe("/universe?project=emma");
    expect(selectionHref({ project: "emma", stage: "rerank" })).toBe(
      "/universe?project=emma&stage=rerank",
    );
  });

  it("can write them for another page, such as the admin's 3D preview", () => {
    expect(selectionHref({ project: null, stage: null }, "/admin/projects/x/universe")).toBe(
      "/admin/projects/x/universe",
    );
    expect(selectionHref({ project: "emma", stage: "rerank" }, "/admin/projects/x/universe")).toBe(
      "/admin/projects/x/universe?project=emma&stage=rerank",
    );
  });
});

describe("universe device tiers", () => {
  const desktop: DeviceHints = {
    width: 1440,
    saveData: false,
    deviceMemory: 8,
    cores: 8,
    renderer: "ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)",
  };

  it("gives a desktop-class GPU on a wide screen the full tier", () => {
    expect(universeTierFor(desktop)).toBe("full");
    expect(universeTierFor({ ...desktop, renderer: "Apple M2" })).toBe("full");
    expect(staticReasonFor(desktop)).toBeNull();
  });

  it("starts integrated and mobile GPUs, and narrow screens, at the reduced tier", () => {
    expect(
      universeTierFor({ ...desktop, renderer: "ANGLE (Intel, Intel(R) UHD Graphics 620)" }),
    ).toBe("reduced");
    expect(universeTierFor({ ...desktop, renderer: "Adreno (TM) 640" })).toBe("reduced");
    expect(universeTierFor({ ...desktop, renderer: "Apple GPU" })).toBe("reduced");
    expect(universeTierFor({ ...desktop, width: 900 })).toBe("reduced");
    // Unlike the hero, a phone still gets 3D here: the visitor asked for it.
    expect(universeTierFor({ ...desktop, width: 390, renderer: "Mali-G78" })).toBe("reduced");
  });

  it("says why a device gets the diagrams instead", () => {
    expect(staticReasonFor({ ...desktop, saveData: true })).toBe("save-data");
    expect(staticReasonFor({ ...desktop, deviceMemory: 1 })).toBe("low-end");
    expect(staticReasonFor({ ...desktop, cores: 2 })).toBe("low-end");
    expect(staticReasonFor({ ...desktop, renderer: null })).toBe("no-webgl");
    expect(staticReasonFor({ ...desktop, renderer: "Google SwiftShader" })).toBe("no-webgl");
    for (const hints of [
      { ...desktop, saveData: true },
      { ...desktop, cores: 2 },
      { ...desktop, renderer: null },
    ]) {
      expect(universeTierFor(hints)).toBeNull();
    }
  });
});

describe("universe overview nodes", () => {
  function project(slug: string, sceneConfig: SceneConfig | null): UniverseProject {
    return {
      id: slug,
      slug,
      title: slug.toUpperCase(),
      category: "Category",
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
      sceneConfig,
    };
  }

  it("draws a documented system as its pipeline's metaphor and keeps the others' glyphs", () => {
    const nodes = universeNodes([
      project("emma", emma),
      project("iris", null),
      project("new-thing", null),
      project("documented", { ...config(), metaphor: "document-stack" }),
    ]);
    expect(nodes.map((node) => [node.slug, node.kind])).toEqual([
      ["emma", "rings"],
      ["iris", "hub"],
      ["new-thing", "node"],
      ["documented", "stack"],
    ]);
  });
});

describe("diagram labels", () => {
  it("wraps between words and after hyphens", () => {
    expect(wrapLabel("02 Voice activity detection", 13, 3)).toEqual([
      "02 Voice",
      "activity",
      "detection",
    ]);
    expect(wrapLabel("06 Tenant-isolated retrieval", 13, 3)).toEqual([
      "06 Tenant-",
      "isolated",
      "retrieval",
    ]);
    expect(wrapLabel("07 Cross-encoder rerank", 13, 3)).toEqual(["07 Cross-", "encoder", "rerank"]);
  });

  it("keeps short labels on one line", () => {
    expect(wrapLabel("05 Escalation", 20, 2)).toEqual(["05 Escalation"]);
  });

  it("ends what doesn't fit with an ellipsis", () => {
    expect(wrapLabel("02 Voice activity detection", 14, 2)).toEqual(["02 Voice", "activity dete…"]);
    expect(wrapLabel("01 Internationalisation", 10, 2)).toEqual(["01", "Internati…"]);
  });
});
