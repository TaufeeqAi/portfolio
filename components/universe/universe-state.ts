import type { SceneState } from "@/components/home/constellation-objects";

/**
 * The universe scene's mutable state. Like the hero, every frame reads one
 * object that GSAP and the controllers write, so nothing re-renders React per
 * frame. It extends the hero's SceneState so the constellation nodes can be
 * reused unchanged.
 */
export type UniverseState = SceneState & {
  /** The project node under the pointer or focus, in the overview. */
  hovered: string | null;
  /** The unfolded project's slug, or null in the overview. */
  open: string | null;
  /** The focused stage's id in the open project. */
  stage: string | null;
  /** The stage under the pointer or focus. */
  hoverStage: string | null;
  /** 0 → 1 as the open project's pipeline unfolds (GSAP). */
  unfold: number;
  /** 0 → 1 as the other systems recede behind it (GSAP). */
  recede: number;
  /** Packets stream along the open pipeline. */
  flow: boolean;
  /** Seconds of packet travel; frozen while motion is reduced. */
  flowTime: number;
  /** flowTime at which a packet last reached each stage, for a short pulse. */
  arrivals: number[];
  /** Render at the full frame rate until this time (performance.now()). */
  busyUntil: number;
  /** 0 overview → 1 unfolded: the depth of field follows it. */
  focus: number;
};

/** Where the camera looks and how far back it sits (GSAP writes these), plus the visitor's bounded orbit. */
export type CameraRig = {
  x: number;
  y: number;
  z: number;
  distance: number;
  azimuth: number;
  polar: number;
  zoom: number;
  targetAzimuth: number;
  targetPolar: number;
  targetZoom: number;
};

/** The world z of an unfolded pipeline: in front of the constellation, which stays as a faint backdrop. */
export const PIPELINE_Z = 2.4;

/** Orbit limits in the unfolded view (plan §7b.5: azimuth ±25°, polar ±15°, bounded zoom). */
export const ORBIT_LIMITS = {
  azimuth: (25 * Math.PI) / 180,
  polar: (15 * Math.PI) / 180,
  minZoom: 0.78,
  maxZoom: 1.3,
};

/**
 * The state for the first frame. A deep link opens with its project already in
 * front of the camera: with motion, the pipeline then assembles out of its
 * node; with reduced motion it is simply there.
 */
export function initialUniverseState(
  count: number,
  reducedMotion: boolean,
  open: string | null,
  stage: string | null,
): UniverseState {
  const unfolded = open !== null;
  return {
    time: 0,
    intro: reducedMotion || unfolded ? 1 : 0,
    exit: 0,
    motion: !reducedMotion,
    preview: open,
    emphasis: Array.from({ length: count }, () => ({ highlight: 0, dim: 0, flash: 0 })),
    hovered: null,
    open,
    stage,
    hoverStage: null,
    unfold: unfolded && reducedMotion ? 1 : 0,
    recede: unfolded ? 1 : 0,
    flow: false,
    flowTime: 0,
    arrivals: [],
    busyUntil: 0,
    focus: unfolded ? 1 : 0,
  };
}

export function initialCameraRig(): CameraRig {
  return {
    x: 0,
    y: 0,
    z: 0,
    distance: 10,
    azimuth: 0,
    polar: 0,
    zoom: 1,
    targetAzimuth: 0,
    targetPolar: 0,
    targetZoom: 1,
  };
}
