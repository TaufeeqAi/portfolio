import type { CSSProperties } from "react";

/**
 * The hero intro's timetable (design spec §10), in milliseconds from the first
 * paint. The text starts at once and never waits for the scene. The scene's
 * parts follow the spec's order: the light, the core, the connectors, then the
 * nodes in a short stagger. Each part lasts --motion-reveal (650 ms); the light
 * fades over --motion-scene (1.1 s).
 */
export const INTRO = {
  /** The eyebrow; every further line of hero text starts one step later. */
  text: 0,
  textStep: 70,
  light: 0,
  core: 150,
  connectors: 300,
  connectorStep: 60,
  nodes: 450,
  nodeStep: 80,
  /** The project list, the preview panel and the link to the universe. */
  controls: 700,
} as const;

/** The intro's full length, with a margin: the last node lands at about 1.4 s. */
export const INTRO_TOTAL_MS = 1600;

/** When one part of the intro starts (see `.intro-*` in app/globals.css). */
export function introAt(ms: number): CSSProperties {
  return { "--intro-at": ms } as CSSProperties;
}
