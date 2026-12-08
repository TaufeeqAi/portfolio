import type { GlyphKind } from "@/lib/projects/glyph";

/**
 * The `projects.scene_config` contract (plan §7b.6): one project's pipeline for
 * the Systems Universe. Plain types and constants only, so client code can use
 * them without bundling the validator (lib/universe/schema.ts).
 */

export const SCENE_METAPHORS = [
  "acoustic-rings",
  "braided-ribbons",
  "document-stack",
  "tool-hub",
  "compute-lattice",
  "generic",
] as const;
export type SceneMetaphor = (typeof SCENE_METAPHORS)[number];

export const STAGE_KINDS = [
  "input",
  "process",
  "model",
  "store",
  "gate",
  "output",
  "tool",
] as const;
export type StageKind = (typeof STAGE_KINDS)[number];

export const EDGE_VARIANTS = ["primary", "branch", "alert"] as const;
export type EdgeVariant = (typeof EDGE_VARIANTS)[number];

export const PIPELINE_LAYOUTS = ["linear", "radial", "fan-out", "converge"] as const;
export type PipelineLayoutKind = (typeof PIPELINE_LAYOUTS)[number];

export const SCENE_ACCENTS = ["teal", "periwinkle"] as const;
export type SceneAccent = (typeof SCENE_ACCENTS)[number];

export type StageMetric = { label: string; value: string; claimId: string };

export type SceneStage = {
  /** Stable and URL-safe: it appears in `/universe?project=…&stage=…`. */
  id: string;
  label: string;
  /** Plain text, shown in the side panel. */
  description: string;
  kind: StageKind;
  metric?: StageMetric;
};

export type SceneEdge = { from: string; to: string; variant?: EdgeVariant };

export type SceneConfig = {
  version: 1;
  metaphor: SceneMetaphor;
  accent?: SceneAccent;
  stages: SceneStage[];
  edges: SceneEdge[];
  layout?: PipelineLayoutKind;
};

export const MAX_STAGES = 16;
export const MAX_EDGES = 32;

/**
 * Claims-ledger entries marked publishable for display beside a stage, with the
 * test conditions the scene shows next to the value (plan §7b.9). A metric whose
 * claimId isn't listed here can't be saved. Empty on purpose: no measured value
 * has a committed, reproducible evaluation yet (decision D9). Add an entry only
 * when the ledger marks the claim "Publish: Yes" with a recorded run.
 */
export const PUBLISHABLE_CLAIMS: Readonly<Record<string, { conditions: string }>> = {};

/** The constellation glyph that stands for each metaphor. */
export const METAPHOR_GLYPH: Record<SceneMetaphor, GlyphKind> = {
  "acoustic-rings": "rings",
  "braided-ribbons": "waves",
  "document-stack": "stack",
  "tool-hub": "hub",
  "compute-lattice": "lattice",
  generic: "node",
};

export const STAGE_KIND_LABELS: Record<StageKind, string> = {
  input: "Input",
  process: "Processing",
  model: "Model",
  store: "Data store",
  gate: "Gate",
  output: "Output",
  tool: "Tool",
};

/** Shown on every unfolded view (plan §7b.9). */
export const ILLUSTRATIVE_CAPTION =
  "Illustrative visualization of the system’s documented architecture — not live data.";
