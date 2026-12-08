/**
 * Which version of the hero's 3D scene a device gets (design spec §9, §11), or
 * null for the static constellation. Pure, so the rules are unit-tested; the
 * hero gathers the hints in the browser.
 */

export type SceneTier = "full" | "reduced" | "compact";

export type DeviceHints = {
  /** Viewport width in CSS pixels. */
  width: number;
  /** The browser's Save-Data preference. */
  saveData: boolean;
  /** navigator.deviceMemory in GB, where the browser reports it. */
  deviceMemory?: number;
  /** navigator.hardwareConcurrency, where reported. */
  cores?: number;
  /**
   * The WebGL renderer string, or null when no hardware-accelerated WebGL 2
   * context could be created.
   */
  renderer: string | null;
};

/** Software rasterisers draw WebGL on the CPU: too slow for an idle animation. */
const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|basic render/i;

/** At or below this width the spec asks for a static composition. */
export const STATIC_MAX_WIDTH = 380;

export function sceneTierFor(hints: DeviceHints): SceneTier | null {
  if (hints.width <= STATIC_MAX_WIDTH) return null;
  if (hints.saveData) return null;
  if (hints.deviceMemory !== undefined && hints.deviceMemory < 2) return null;
  if (hints.cores !== undefined && hints.cores <= 2) return null;
  if (hints.renderer === null || SOFTWARE_RENDERER.test(hints.renderer)) return null;
  if (hints.width >= 1024) return "full";
  if (hints.width >= 768) return "reduced";
  return "compact";
}

/** The highest device-pixel ratio each tier renders at (spec §11: cap density on mobile). */
export const DPR_CAP: Record<SceneTier, number> = { full: 2, reduced: 1.5, compact: 1.5 };

/**
 * Frames per second for the idle animation (whole divisors of 60 Hz); pointer
 * movement raises it to 60.
 */
export const IDLE_FPS: Record<SceneTier, number> = { full: 30, reduced: 30, compact: 20 };

/** Pointer parallax strength (spec §6, §9): reduced on tablets, none on phones. */
export const PARALLAX: Record<SceneTier, number> = { full: 1, reduced: 0.6, compact: 0 };
