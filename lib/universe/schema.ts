import { z } from "zod";
import {
  EDGE_VARIANTS,
  MAX_EDGES,
  MAX_STAGES,
  PIPELINE_LAYOUTS,
  PUBLISHABLE_CLAIMS,
  SCENE_ACCENTS,
  SCENE_METAPHORS,
  STAGE_KINDS,
  type SceneConfig,
} from "./types";

/**
 * Validation for `projects.scene_config` (plan §7b.6). The admin editor and the
 * save action use it to reject invalid configs; public reads use it again, so a
 * row edited outside the admin can never break /universe (it shows as a project
 * without an architecture instead).
 */

const STAGE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const text = (max: number, what: string) =>
  z
    .string(`Write ${what} as text.`)
    .trim()
    .min(1, `Write ${what}.`)
    .max(max, `Keep ${what} under ${max} characters.`);

const metricSchema = z.strictObject({
  label: text(40, "the metric's label"),
  value: text(24, "the metric's value"),
  claimId: z
    .string("Give the claims-ledger id.")
    .trim()
    .refine(
      (id) => Object.hasOwn(PUBLISHABLE_CLAIMS, id),
      "Only claims marked publishable in the claims ledger can be shown (none are yet).",
    ),
});

const stageSchema = z.strictObject({
  id: z
    .string("Give the stage an id.")
    .trim()
    .min(1, "Give the stage an id.")
    .max(40, "Keep the id under 40 characters.")
    .regex(STAGE_ID, "Use lowercase letters, numbers and single hyphens in the id."),
  label: text(48, "a label"),
  description: text(400, "a description"),
  kind: z.enum(STAGE_KINDS, `Choose a kind: ${STAGE_KINDS.join(", ")}.`),
  metric: metricSchema.optional(),
});

const edgeSchema = z.strictObject({
  from: z.string("Name the stage this edge starts at.").trim(),
  to: z.string("Name the stage this edge ends at.").trim(),
  variant: z.enum(EDGE_VARIANTS, `Choose a variant: ${EDGE_VARIANTS.join(", ")}.`).optional(),
});

export const sceneConfigSchema = z
  .strictObject({
    version: z.literal(1, "Set version to 1."),
    metaphor: z.enum(SCENE_METAPHORS, `Choose a metaphor: ${SCENE_METAPHORS.join(", ")}.`),
    accent: z.enum(SCENE_ACCENTS, `Choose an accent: ${SCENE_ACCENTS.join(", ")}.`).optional(),
    stages: z
      .array(stageSchema, "List the stages.")
      .min(2, "A pipeline needs at least two stages.")
      .max(MAX_STAGES, `Keep it to ${MAX_STAGES} stages or fewer.`),
    edges: z
      .array(edgeSchema, "List the edges.")
      .min(1, "Connect the stages with at least one edge.")
      .max(MAX_EDGES, `Keep it to ${MAX_EDGES} edges or fewer.`),
    layout: z.enum(PIPELINE_LAYOUTS, `Choose a layout: ${PIPELINE_LAYOUTS.join(", ")}.`).optional(),
  })
  .superRefine((config, context) => {
    const index = new Map<string, number>();
    config.stages.forEach((stage, position) => {
      if (index.has(stage.id)) {
        context.addIssue({
          code: "custom",
          path: ["stages", position, "id"],
          message: `Another stage already uses the id “${stage.id}”.`,
        });
      } else {
        index.set(stage.id, position);
      }
    });

    const seen = new Set<string>();
    const connected = new Set<string>();
    const outgoing = new Map<string, string[]>();
    config.edges.forEach((edge, position) => {
      let valid = true;
      for (const end of ["from", "to"] as const) {
        if (!index.has(edge[end])) {
          valid = false;
          context.addIssue({
            code: "custom",
            path: ["edges", position, end],
            message: `No stage has the id “${edge[end]}”.`,
          });
        }
      }
      if (!valid) return;
      if (edge.from === edge.to) {
        context.addIssue({
          code: "custom",
          path: ["edges", position],
          message: "An edge can't connect a stage to itself.",
        });
        return;
      }
      const key = `${edge.from}→${edge.to}`;
      if (seen.has(key)) {
        context.addIssue({
          code: "custom",
          path: ["edges", position],
          message: "This edge is listed twice.",
        });
        return;
      }
      seen.add(key);
      connected.add(edge.from).add(edge.to);
      outgoing.set(edge.from, [...(outgoing.get(edge.from) ?? []), edge.to]);
    });

    config.stages.forEach((stage, position) => {
      if (index.get(stage.id) === position && !connected.has(stage.id)) {
        context.addIssue({
          code: "custom",
          path: ["stages", position],
          message: `Connect “${stage.id}” to the pipeline with an edge.`,
        });
      }
    });

    const looped = stageInLoop([...index.keys()], outgoing);
    if (looped) {
      context.addIssue({
        code: "custom",
        path: ["edges"],
        message: `The edges form a loop through “${looped}”. A pipeline has to flow one way.`,
      });
    }
  });

/** A stage that sits on a cycle, or null when the graph is acyclic (Kahn's algorithm). */
function stageInLoop(ids: string[], outgoing: Map<string, string[]>): string | null {
  const incoming = new Map(ids.map((id) => [id, 0]));
  for (const targets of outgoing.values()) {
    for (const target of targets) incoming.set(target, (incoming.get(target) ?? 0) + 1);
  }
  const ready = ids.filter((id) => incoming.get(id) === 0);
  let visited = 0;
  while (ready.length > 0) {
    const id = ready.pop()!;
    visited += 1;
    for (const target of outgoing.get(id) ?? []) {
      const remaining = (incoming.get(target) ?? 0) - 1;
      incoming.set(target, remaining);
      if (remaining === 0) ready.push(target);
    }
  }
  if (visited === ids.length) return null;
  return ids.find((id) => (incoming.get(id) ?? 0) > 0) ?? null;
}

/** "Stage 4 · id: …" — one line per problem, numbered the way the editor shows them. */
export function describeConfigIssues(error: z.ZodError, limit = 6): string[] {
  const lines = error.issues.map((issue) => {
    const [list, position, ...rest] = issue.path;
    let where = "";
    if ((list === "stages" || list === "edges") && typeof position === "number") {
      where = `${list === "stages" ? "Stage" : "Edge"} ${position + 1}`;
      if (rest.length > 0) where += ` · ${rest.join(".")}`;
    } else if (issue.path.length > 0) {
      where = issue.path.join(".");
    }
    return where ? `${where}: ${issue.message}` : issue.message;
  });
  const unique = [...new Set(lines)];
  return unique.length > limit
    ? [...unique.slice(0, limit), `…and ${unique.length - limit} more.`]
    : unique;
}

export type SceneConfigParse =
  { ok: true; config: SceneConfig | null } | { ok: false; errors: string[] };

/** The admin's JSON text: empty clears the architecture; otherwise it must be a valid config. */
export function parseSceneConfigText(input: string): SceneConfigParse {
  if (input.trim() === "") return { ok: true, config: null };
  let value: unknown;
  try {
    value = JSON.parse(input);
  } catch (error) {
    const reason = error instanceof Error ? error.message : "it can't be parsed";
    return { ok: false, errors: [`This isn't valid JSON: ${reason}`] };
  }
  const parsed = sceneConfigSchema.safeParse(value);
  return parsed.success
    ? { ok: true, config: parsed.data }
    : { ok: false, errors: describeConfigIssues(parsed.error) };
}

/** A stored value as the public pages use it: a valid config, or null. */
export function readSceneConfig(value: unknown): SceneConfig | null {
  if (value === null || value === undefined) return null;
  const parsed = sceneConfigSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}
