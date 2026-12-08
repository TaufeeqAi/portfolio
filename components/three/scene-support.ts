import { Component, useSyncExternalStore, type ReactNode } from "react";
import type { DeviceHints } from "@/lib/projects/scene-tier";

/**
 * Browser checks shared by the two 3D scenes (the home hero and /universe).
 * Both decide in the browser whether a device gets WebGL at all, and both keep
 * an HTML version that works without it.
 */

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function useReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );
}

/** The renderer behind a hardware-accelerated WebGL 2 context, or null. */
export function webglRenderer(): string | null {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    if (!gl) return null;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return renderer;
  } catch {
    return null;
  }
}

/** What the tier rules need to know about this browser and device. */
export function browserHints(): DeviceHints {
  const browser = navigator as Navigator & {
    connection?: { saveData?: boolean };
    deviceMemory?: number;
  };
  return {
    width: window.innerWidth,
    saveData: browser.connection?.saveData === true,
    deviceMemory: browser.deviceMemory,
    cores: browser.hardwareConcurrency || undefined,
    renderer: webglRenderer(),
  };
}

/** Runs `task` once the page is idle (or after a short delay); returns a cancel function. */
export function whenIdle(task: () => void, timeout = 2000): () => void {
  if ("requestIdleCallback" in window) {
    const handle = window.requestIdleCallback(task, { timeout });
    return () => window.cancelIdleCallback(handle);
  }
  const handle = setTimeout(task, Math.min(timeout, 300));
  return () => clearTimeout(handle);
}

/** If a scene's code fails to load or its canvas throws, the HTML version simply stays. */
export class SceneBoundary extends Component<
  { onError: () => void; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch() {
    this.props.onError();
  }

  override render() {
    return this.state.failed ? null : this.props.children;
  }
}
