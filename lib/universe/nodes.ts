import type { UniverseProject } from "@/lib/content/types";
import { constellationNodes, type ConstellationNode } from "@/lib/projects/constellation";
import { METAPHOR_GLYPH } from "./types";

/**
 * The universe's overview: the hero's constellation layout, with each system
 * that has a documented pipeline drawn as its pipeline's metaphor. Systems
 * without one keep their usual glyph and link to their case study.
 */
export function universeNodes(projects: UniverseProject[]): ConstellationNode[] {
  return constellationNodes(projects).map((node) => {
    const config = projects.find((project) => project.slug === node.slug)?.sceneConfig;
    return config ? { ...node, kind: METAPHOR_GLYPH[config.metaphor] } : node;
  });
}
