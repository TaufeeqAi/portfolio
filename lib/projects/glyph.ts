import type { CapabilityGroup } from "@/lib/content/types";

/**
 * Which abstract visual stands for a project (design spec §6 node descriptions).
 * The SVG glyphs (components/projects/project-glyph.tsx) and the 3D constellation
 * nodes (components/home/constellation-objects.tsx) both draw from this one choice.
 */
export type GlyphKind = "lattice" | "rings" | "waves" | "hub" | "stack" | "node";

const GLYPH_BY_SLUG: Record<string, GlyphKind> = {
  "agent-compute-fabric": "lattice",
  emma: "rings",
  koyalai: "waves",
  iris: "hub",
  "pdf-rag": "stack",
};

const GLYPH_BY_CAPABILITY: Record<CapabilityGroup, GlyphKind> = {
  agents: "hub",
  voice: "rings",
  retrieval: "stack",
  backend: "lattice",
};

export function glyphFor(slug: string, capabilities: CapabilityGroup[]): GlyphKind {
  return GLYPH_BY_SLUG[slug] ?? (capabilities[0] ? GLYPH_BY_CAPABILITY[capabilities[0]] : "node");
}
