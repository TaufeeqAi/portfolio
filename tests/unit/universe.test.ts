import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { UniverseProject } from "@/lib/content/types";
import type { DeviceHints } from "@/lib/projects/scene-tier";
import {
  bezierPoint,
  layoutPipeline,
  SIDE_LABEL_OFFSET,
  STAGE_RADIUS,
  type LaidOutStage,
} from "@/lib/universe/layout";
import { wrapLabel } from "@/lib/universe/labels";
import { universeNodes } from "@/lib/universe/nodes";
import { parseSceneConfigText, readSceneConfig, sceneConfigSchema } from "@/lib/universe/schema";
import { parseSelection, selectionHref } from "@/lib/universe/selection";
import { staticReasonFor, universeTierFor } from "@/lib/universe/tier";
import type { SceneConfig } from "@/lib/universe/types";

/** Every pipeline in supabase/seed.sql, by project slug, exactly as stored. */
function seededConfigs(): Map<string, unknown> {
  const seed = readFileSync(join(process.cwd(), "supabase", "seed.sql"), "utf8");
  const pattern =
    /set scene_config = \$scene\$([\s\S]*?)\$scene\$::jsonb\s+where slug = '([a-z0-9-]+)'/g;
  return new Map([...seed.matchAll(pattern)].map((match) => [match[2]!, JSON.parse(match[1]!)]));
}

const seeded = seededConfigs();
const FLAGSHIPS = ["agent-compute-fabric", "emma", "koyalai", "iris", "pdf-rag"];
/** Seeded as drafts: their pipelines must be valid before the owner publishes them. */
const SEEDED_DRAFTS = ["arogya-ai", "nexus9"];
const emma = sceneConfigSchema.parse(seeded.get("emma"));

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
  it("accepts every seeded pipeline: one for each flagship and each seeded draft", () => {
    expect([...seeded.keys()].sort()).toEqual([...FLAGSHIPS, ...SEEDED_DRAFTS].sort());
    for (const [slug, value] of seeded) {
      const parsed = sceneConfigSchema.safeParse(value);
      expect(parsed.success, `${slug}: ${parsed.error?.message}`).toBe(true);
    }
  });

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
    expect(readSceneConfig(seeded.get("emma"))?.stages).toHaveLength(11);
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

  it("centres the stages and keeps modules apart, for every seeded pipeline", () => {
    for (const [slug, value] of seeded) {
      for (const orientation of ["landscape", "portrait"] as const) {
        const layout = layoutPipeline(sceneConfigSchema.parse(value), orientation);
        const { minX, maxX, minY, maxY } = layout.bounds;
        expect(minX + maxX, slug).toBeCloseTo(0);
        expect(minY + maxY, slug).toBeCloseTo(0);
        for (const a of layout.stages) {
          for (const b of layout.stages) {
            if (a === b) continue;
            const distance = Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y);
            expect(distance, `${slug} ${orientation}: ${a.id} and ${b.id}`).toBeGreaterThan(
              STAGE_RADIUS * 2.5,
            );
          }
        }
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

  const tools = ["discord", "telegram", "finance", "web", "rag"];
  const fan = () =>
    config({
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

  it("fans parallel stages out on both sides of the main path", () => {
    const layout = layoutPipeline(sceneConfigSchema.parse(fan()));
    const lanes = layout.stages
      .filter((stage) => tools.includes(stage.id))
      .map((stage) => stage.lane);
    expect([...lanes].sort((a, b) => a - b)).toEqual([-2, -1, 0, 1, 2]);
    expect(new Set(layout.stages.map((stage) => stage.line))).toEqual(new Set([0]));
    expect(layout.routes).toHaveLength(5);
  });

  it("lets an input that joins later wait just before the stage it feeds", () => {
    const join = config({
      layout: "converge",
      stages: [
        { id: "upload", label: "Upload", description: "In.", kind: "input" },
        { id: "parse", label: "Parse", description: "Parses.", kind: "process" },
        { id: "store", label: "Store", description: "Keeps.", kind: "store" },
        { id: "question", label: "Question", description: "Asks.", kind: "input" },
        { id: "search", label: "Search", description: "Finds.", kind: "process" },
        { id: "answer", label: "Answer", description: "Out.", kind: "output" },
      ],
      edges: [
        { from: "upload", to: "parse" },
        { from: "parse", to: "store" },
        { from: "store", to: "search" },
        { from: "question", to: "search" },
        { from: "search", to: "answer" },
      ],
    });
    const byId = new Map(
      layoutPipeline(sceneConfigSchema.parse(join)).stages.map((stage) => [stage.id, stage]),
    );
    const question = byId.get("question")!;
    expect(question.rank).toBe(byId.get("search")!.rank - 1);
    expect(question.lane).not.toBe(0);
    expect(question.position.x).toBeCloseTo(byId.get("store")!.position.x);
  });

  it("labels a stack of parallel stages beside them, and its ends outside it", () => {
    const layout = layoutPipeline(sceneConfigSchema.parse(fan()));
    const side = new Map(
      layout.stages
        .filter((stage) => tools.includes(stage.id))
        .map((stage) => [stage.lane, stage.labelSide]),
    );
    expect(Object.fromEntries(side)).toEqual({
      "2": "above",
      "1": "right",
      "0": "right",
      "-1": "right",
      "-2": "below",
    });
    // A label beside its module gets the room up to the next module in its row.
    const middle = layout.stages.find((stage) => tools.includes(stage.id) && stage.lane === 0)!;
    const outer = layout.stages.find((stage) => tools.includes(stage.id) && stage.lane === 1)!;
    expect(middle.labelRoom).toBeGreaterThan(0);
    expect(middle.labelRoom).toBeLessThan(outer.labelRoom);
    // Portrait labels always sit below their modules.
    const portrait = layoutPipeline(sceneConfigSchema.parse(fan()), "portrait");
    expect(new Set(portrait.stages.map((stage) => stage.labelSide))).toEqual(new Set(["below"]));
  });

  it("moves one of two labels that would face each other across a gap", () => {
    // Seven stages wrap onto two lines of four. The alert branch leaves the
    // first line's last stage and lands in the second line's outward lane,
    // which points back up at it.
    const ids = ["a", "b", "c", "d", "e", "f", "g"];
    const wrapped = config({
      stages: [
        ...ids.map((id) => ({ id, label: id, description: "Step.", kind: "process" as const })),
        { id: "alarm", label: "Alarm", description: "Alert.", kind: "output" },
      ],
      edges: [
        ...ids.slice(1).map((id, index) => ({ from: ids[index]!, to: id })),
        { from: "d", to: "alarm", variant: "alert" },
      ],
    });
    const layout = layoutPipeline(sceneConfigSchema.parse(wrapped));
    const byId = new Map(layout.stages.map((stage) => [stage.id, stage]));
    const alarm = byId.get("alarm")!;
    const overhead = byId.get("d")!;
    expect(alarm.line).toBe(1);
    expect(alarm.position.x).toBeCloseTo(overhead.position.x);
    expect(alarm.labelSide).toBe("above");
    expect(overhead.labelSide).toBe("above");
  });

  it("gives every seeded label room on its side", () => {
    const inColumn = (a: LaidOutStage, b: LaidOutStage) =>
      Math.abs(a.position.x - b.position.x) < 0.6;
    const inRow = (a: LaidOutStage, b: LaidOutStage) => Math.abs(a.position.y - b.position.y) < 0.6;
    for (const [slug, value] of seeded) {
      const layout = layoutPipeline(sceneConfigSchema.parse(value), "landscape");
      for (const stage of layout.stages) {
        const others = layout.stages.filter((other) => other !== stage);
        const where = `${slug}: ${stage.id} (${stage.labelSide})`;
        if (stage.labelSide === "above" || stage.labelSide === "below") {
          const up = stage.labelSide === "above" ? 1 : -1;
          // Nothing too close on the label's side...
          for (const other of others.filter((other) => inColumn(stage, other))) {
            const distance = (other.position.y - stage.position.y) * up;
            if (distance > 0) expect(distance, where).toBeGreaterThanOrEqual(1.2);
            // ...and no label facing it across the same gap.
            const facing = stage.labelSide === "above" ? "below" : "above";
            if (distance > 0 && other.labelSide === facing) {
              expect(distance, `${where} faces ${other.id}`).toBeGreaterThanOrEqual(2.4);
            }
          }
          // Nor a label beside its module running along the row it hangs into.
          for (const other of others) {
            if (other.labelSide !== "right" && other.labelSide !== "left") continue;
            const gap = (other.position.y - stage.position.y) * up;
            if (gap <= 0 || gap >= 1.2) continue;
            const direction = other.labelSide === "right" ? 1 : -1;
            const start = other.position.x + direction * SIDE_LABEL_OFFSET;
            const end = start + direction * other.labelRoom;
            const clear =
              stage.position.x <= Math.min(start, end) - 0.6 ||
              stage.position.x >= Math.max(start, end) + 0.6;
            expect(clear, `${where} hangs over ${other.id}'s label`).toBe(true);
          }
        } else {
          const direction = stage.labelSide === "right" ? 1 : -1;
          const reach = SIDE_LABEL_OFFSET + stage.labelRoom + STAGE_RADIUS;
          for (const other of others.filter((other) => inRow(stage, other))) {
            const distance = (other.position.x - stage.position.x) * direction;
            if (distance > 0)
              expect(distance, `${where} reaches ${other.id}`).toBeGreaterThan(reach);
          }
        }
      }
    }
  });

  it("keeps EMMA's labels where they were", () => {
    const layout = layoutPipeline(emma, "landscape");
    for (const stage of layout.stages) {
      expect(stage.labelSide, stage.id).toBe(stage.id === "escalation" ? "above" : "below");
    }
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
