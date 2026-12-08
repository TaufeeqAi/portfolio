import type { DeviceHints } from "@/lib/projects/scene-tier";

/**
 * Device tiers for /universe (plan §7b.8). Pure, so the rules are unit-tested;
 * the page gathers the hints in the browser.
 *
 * - full: desktop-class GPU and a wide screen. Post-processing (selective
 *   bloom, depth of field), the core's noise shader, every particle.
 * - reduced: phones, tablets and integrated GPUs, or a full-tier device that
 *   can't hold its frame rate. No post-processing, half the particles,
 *   simpler materials, DPR capped at 1.5.
 * - null (static): no hardware WebGL, Save-Data, a very low-end device, or the
 *   visitor's own choice. The HTML panel with diagrams instead of a canvas.
 */

export type UniverseTier = "full" | "reduced";

const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|basic render/i;
/** Integrated and mobile GPUs start at the reduced tier. Apple silicon counts as desktop-class. */
const MODEST_GPU = /intel|mali|adreno|powervr|videocore|apple gpu|immortalis/i;

/** Why a device gets the static tier, so the page can say so plainly. */
export type StaticReason = "save-data" | "low-end" | "no-webgl";

export function staticReasonFor(hints: DeviceHints): StaticReason | null {
  if (hints.saveData) return "save-data";
  if (hints.deviceMemory !== undefined && hints.deviceMemory < 2) return "low-end";
  if (hints.cores !== undefined && hints.cores <= 2) return "low-end";
  if (hints.renderer === null || SOFTWARE_RENDERER.test(hints.renderer)) return "no-webgl";
  return null;
}

export function universeTierFor(hints: DeviceHints): UniverseTier | null {
  if (staticReasonFor(hints) !== null || hints.renderer === null) return null;
  if (hints.width >= 1024 && !MODEST_GPU.test(hints.renderer)) return "full";
  return "reduced";
}

export const UNIVERSE_DPR_CAP: Record<UniverseTier, number> = { full: 2, reduced: 1.5 };

/** Frames per second while nothing streams (whole divisors of 60 Hz). */
export const UNIVERSE_IDLE_FPS: Record<UniverseTier, number> = { full: 30, reduced: 30 };

/**
 * Frames per second while an open pipeline's packets stream: every frame on the
 * full tier, and the reduced tier's 30 fps target on phones and integrated GPUs.
 */
export const UNIVERSE_FLOW_FPS: Record<UniverseTier, number> = { full: 60, reduced: 30 };

/**
 * The full tier steps down to reduced, once, when the median frame takes longer
 * than this (about 45 fps) while the scene renders at its full rate, or the
 * average takes longer than STEP_DOWN_AVERAGE_MS (30 fps). It never steps back up.
 */
export const STEP_DOWN_FRAME_MS = 22;
export const STEP_DOWN_AVERAGE_MS = 33;
