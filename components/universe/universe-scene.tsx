"use client";

import { Canvas, useFrame, type RootState } from "@react-three/fiber";
import gsap from "gsap";
import {
  lazy,
  memo,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  type WheelEvent as ReactWheelEvent,
} from "react";
import { MathUtils, setConsoleFunction, Vector3, type Object3D } from "three";
import {
  EmphasisController,
  INTRO_SECONDS,
  SCENE_DETAIL,
  SystemNode,
} from "@/components/home/constellation-objects";
import {
  CONSTELLATION_FRAME,
  FRAME_CENTER,
  type ConstellationNode,
  type Vec3,
} from "@/lib/projects/constellation";
import {
  layoutPipeline,
  SIDE_LABEL_OFFSET,
  STAGE_RADIUS,
  type LabelSide,
  type LaidOutStage,
  type Orientation,
  type PipelineLayout,
} from "@/lib/universe/layout";
import {
  STEP_DOWN_AVERAGE_MS,
  STEP_DOWN_FRAME_MS,
  UNIVERSE_DPR_CAP,
  UNIVERSE_FLOW_FPS,
  UNIVERSE_IDLE_FPS,
  type UniverseTier,
} from "@/lib/universe/tier";
import type { SceneAccent, SceneConfig } from "@/lib/universe/types";
import { cn } from "@/lib/utils/cn";
import { sharedTime } from "./universe-materials";
import { Pipeline } from "./universe-pipeline";
import {
  initialCameraRig,
  initialUniverseState,
  ORBIT_LIMITS,
  PIPELINE_Z,
  type CameraRig,
  type UniverseState,
} from "./universe-state";
import {
  Connectors,
  Dust,
  Haze,
  NodeShell,
  UniverseCore,
  type LabelRegistry,
} from "./universe-world";

/**
 * The Systems Universe scene (plan §7b): the overview constellation, and the
 * open project's living architecture. Loaded with next/dynamic only on
 * /universe, only after the device passes the capability check.
 *
 * One director owns every transition. GSAP tweens two plain objects, the scene
 * state (unfold, recede, focus) and the camera rig (where the camera looks and
 * how far back it sits); a single controller turns the rig into the camera's
 * transform each frame. GSAP never touches the camera, and the visitor's orbit
 * only moves the rig's bounded orbit targets.
 *
 * Rendering is on demand: a small ticker asks for frames at an idle rate, at
 * the full rate during transitions and interaction, and not at all while the
 * tab is hidden. With reduced motion nothing moves on its own; frames are
 * drawn only when something changes, and selections cut through a short
 * opacity crossfade instead of a camera flight.
 */

// React Three Fiber 9 still creates a THREE.Clock, which three.js now marks as
// deprecated. Drop that one notice from visitors' consoles; pass the rest on.
setConsoleFunction((type, message, ...params) => {
  if (type === "warn" && message.startsWith("THREE.Clock:")) return;
  console[type](message, ...params);
});

// Lets the end-to-end tests prove this chunk never loads on other routes.
if (typeof window !== "undefined") {
  (window as Window & { __universeScene?: boolean }).__universeScene = true;
}

const UniverseEffects = lazy(() => import("./universe-effects"));

export type UniversePipelineSource = { slug: string; config: SceneConfig };

export type UniverseSceneProps = {
  nodes: ConstellationNode[];
  pipelines: UniversePipelineSource[];
  tier: UniverseTier;
  reducedMotion: boolean;
  project: string | null;
  stage: string | null;
  /** The node previewed from the panel or the canvas. */
  preview: string | null;
  /** The stage previewed from the panel or the canvas. */
  hoverStage: string | null;
  /** The panel laid over the canvas: the camera frames what it leaves visible. */
  panel: RefObject<HTMLElement | null>;
  onReady: () => void;
  onContextLost: () => void;
  onContextRestored: () => void;
  /** The full tier couldn't hold its frame rate: drop to the reduced tier. */
  onStepDown: () => void;
  onHoverNode: (slug: string | null) => void;
  onSelectNode: (slug: string) => void;
  onHoverStage: (id: string | null) => void;
  onSelectStage: (id: string) => void;
  /** A click on empty space. */
  onBackground: () => void;
};

/** Vertical field of view, in degrees. */
const FOV = 40;
const TAN = Math.tan((FOV * Math.PI) / 360);
/** Room kept clear for the Exit bar along the top edge, in CSS pixels. */
const TOP_INSET = 64;
/** Frame pacing samples (taken while rendering at the full rate) before a tier or resolution step. */
const PACING_SAMPLES = 45;
/** A slow device decides sooner: after this long, with at least PACING_MIN_SAMPLES. */
const PACING_WINDOW_MS = 1500;
const PACING_MIN_SAMPLES = 3;
/** After the first frame, render continuously this long, so a slow device shows itself early. */
const WARM_UP_MS = 4000;
/** On the reduced tier, a median frame gap above this, or an average above SLOW_AVERAGE_MS, lowers the resolution. */
const SLOW_FRAME_MS = 28;
const SLOW_AVERAGE_MS = 50;
/** How far the camera leans towards a focused stage: within the pipeline's margins, so nothing leaves the frame. */
const FOCUS_LEAN = 0.12;
/** Screen room kept above and below a pipeline for its two-line labels, in CSS pixels. */
const LABEL_ROOM_Y = 28;
/** Stage labels closer than this vertically share a row and must not overlap. */
const LABEL_BAND_PX = 40;
/** How each stage label sits against its anchor (see labelAnchor in the pipeline). */
const LABEL_PLACEMENT: Record<LabelSide, string> = {
  above: "-translate-x-1/2 -translate-y-full",
  below: "-translate-x-1/2",
  right: "-translate-y-1/2 text-left",
  left: "-translate-x-full -translate-y-1/2 text-right",
};
/** With less room than this per label, stage labels show their numbers only... */
const COMPACT_ROOM_PX = 64;
/** ...until there is this much again (a gap, so they don't flicker at the threshold). */
const FULL_ROOM_PX = 76;
/** The focused label stays this far inside the canvas edges. */
const LABEL_EDGE_PX = 8;
/** Keep the full frame rate this long after an interaction. */
const SETTLE_MS = 800;
/** A pointer that moves further than this between press and release is orbiting, not clicking. */
const DRAG_PX = 6;
/** The reduced-motion crossfade, each way. */
const VEIL_MS = 160;

type Frame = {
  width: number;
  height: number;
  inset: { top: number; right: number; bottom: number };
};
type Pose = { x: number; y: number; z: number; distance: number };
type Content = { x: number; y: number; z: number; width: number; height: number };
type PipelineEntry = { landscape: PipelineLayout; portrait: PipelineLayout; accent: SceneAccent };

function subscribeVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

/** Portrait pipelines run down the screen; they take over when the visible area is taller than wide. */
function orientationOf(frame: Frame): Orientation {
  const width = frame.width - frame.inset.right;
  const height = frame.height - frame.inset.top - frame.inset.bottom;
  return width / Math.max(1, height) < 0.9 ? "portrait" : "landscape";
}

/**
 * Backs the camera off until `content` fits the part of the canvas the panel
 * and the Exit bar leave visible, less `padY` pixels above and below and
 * `padX` pixels at each side, and shifts its target so the content is
 * centred in what remains.
 */
function fit(content: Content, frame: Frame, padY = 0, padX = { left: 0, right: 0 }): Pose {
  const { width, height, inset } = frame;
  const visibleWidth = Math.max(160, width - inset.right - padX.left - padX.right);
  const visibleHeight = Math.max(160, height - inset.top - inset.bottom - 2 * padY);
  const distance = Math.max(
    (content.height * height) / (visibleHeight * 2 * TAN),
    (content.width * height) / (visibleWidth * 2 * TAN),
  );
  const perPixel = (2 * distance * TAN) / Math.max(1, height);
  return {
    x: content.x + ((inset.right + padX.right - padX.left) / 2) * perPixel,
    y: content.y + ((inset.top - inset.bottom) / 2) * perPixel,
    z: content.z,
    distance,
  };
}

const OVERVIEW: Content = {
  x: FRAME_CENTER.x,
  y: FRAME_CENTER.y,
  z: 0,
  width: CONSTELLATION_FRAME.width,
  height: CONSTELLATION_FRAME.height,
};

/** World units framed beside the outermost stage centres: the module and room for a label. */
const MARGIN_X = STAGE_RADIUS + 0.75;

/** The open pipeline's stage centres plus room for the modules and their labels. */
function pipelineContent(layout: PipelineLayout, origin: Vec3): Content {
  const { minX, maxX, minY, maxY } = layout.bounds;
  return {
    x: origin[0] + (minX + maxX) / 2,
    y: origin[1] + (minY + maxY) / 2,
    z: PIPELINE_Z,
    width: maxX - minX + 2 * MARGIN_X,
    height: maxY - minY + 2 * (STAGE_RADIUS + 0.6),
  };
}

/** About how wide a stage label is on one line, in CSS pixels: "05 Name" in 11 px monospace, in its chip. */
const labelWidth = (stage: LaidOutStage) => (stage.label.length + 3) * 7.3 + 14;

/**
 * Pixels to keep clear at each side, given a first fit, so a label beside its
 * module (at most as wide as its room) ends inside the view rather than under
 * the panel or past the edge.
 */
function sideLabelPadding(layout: PipelineLayout, pose: Pose, frame: Frame) {
  const perPixel = (2 * pose.distance * TAN) / Math.max(1, frame.height);
  const { minX, maxX } = layout.bounds;
  const pad = { left: 0, right: 0 };
  for (const stage of layout.stages) {
    if (stage.labelSide !== "right" && stage.labelSide !== "left") continue;
    const width = Math.min(labelWidth(stage), stage.labelRoom / perPixel);
    const framed =
      stage.labelSide === "right"
        ? maxX + MARGIN_X - stage.position.x - SIDE_LABEL_OFFSET
        : stage.position.x - SIDE_LABEL_OFFSET - (minX - MARGIN_X);
    const over = width - framed / perPixel;
    if (over > 0) pad[stage.labelSide] = Math.max(pad[stage.labelSide], over + LABEL_EDGE_PX);
  }
  return pad;
}

export default function UniverseScene({
  nodes,
  pipelines,
  tier,
  reducedMotion,
  project,
  stage,
  preview,
  hoverStage,
  panel,
  onReady,
  onContextLost,
  onContextRestored,
  onStepDown,
  onHoverNode,
  onSelectNode,
  onHoverStage,
  onSelectStage,
  onBackground,
}: UniverseSceneProps) {
  const entries = useMemo(
    () =>
      new Map<string, PipelineEntry>(
        pipelines.map(({ slug, config }) => [
          slug,
          {
            landscape: layoutPipeline(config, "landscape"),
            portrait: layoutPipeline(config, "portrait"),
            accent: config.accent ?? "teal",
          },
        ]),
      ),
    [pipelines],
  );
  const origins = useMemo(
    () => new Map<string, Vec3>(nodes.map((node) => [node.slug, node.position])),
    [nodes],
  );

  const scene = useRef<UniverseState>(
    initialUniverseState(nodes.length, reducedMotion, project, stage),
  );
  const rig = useRef<CameraRig>(initialCameraRig());
  const frame = useRef<Frame>({
    width: 1,
    height: 1,
    inset: { top: TOP_INSET, right: 0, bottom: 0 },
  });
  /** Whether `frame` holds a real measurement yet; poses computed before it are placeholders. */
  const measured = useRef(false);
  const anchors = useRef(new Map<string, { object: Object3D; local: Vector3 }>());
  const invalidate = useRef<(() => void) | null>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const veilTimer = useRef(0);
  const destination = useRef({ project, stage });
  const interactUntil = useRef(0);
  const drag = useRef({ active: false, moved: false, x: 0, y: 0, id: -1 });
  const steppedDown = useRef(false);
  /** False once unmounting: the renderer's own disposal then loses the context on purpose. */
  const alive = useRef(true);
  const readyOnce = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLDivElement>(null);

  const [rendered, setRendered] = useState<string | null>(project);
  const [orientation, setOrientation] = useState<Orientation>("landscape");
  const [ready, setReady] = useState(false);
  /** While the graphics context is lost nothing can be drawn, so no frames are asked for. */
  const [lost, setLost] = useState(false);
  /** Resolution steps taken on a reduced-tier device that still can't keep up. */
  const [slowSteps, setSlowSteps] = useState(0);
  const hidden = useSyncExternalStore(
    subscribeVisibility,
    () => document.visibilityState === "hidden",
    () => false,
  );
  const dpr = Math.max(
    1,
    Math.min(window.devicePixelRatio || 1, UNIVERSE_DPR_CAP[tier]) * 0.75 ** slowSteps,
  );

  const requestFrame = useCallback(() => invalidate.current?.(), []);
  const interact = useCallback(() => {
    interactUntil.current = performance.now() + SETTLE_MS;
    invalidate.current?.();
  }, []);

  const register = useCallback<LabelRegistry>((key, object, local) => {
    if (object) anchors.current.set(key, { object, local: local ?? new Vector3() });
    else anchors.current.delete(key);
  }, []);

  /** Where the camera belongs for a selection, in the current frame. */
  const poseFor = useCallback(
    (target: string | null, focus: string | null): Pose => {
      const entry = target ? entries.get(target) : undefined;
      if (!target || !entry) return fit(OVERVIEW, frame.current);
      const layout = entry[orientationOf(frame.current)];
      const origin = origins.get(target) ?? [0, 0, 0];
      const content = pipelineContent(layout, origin);
      const first = fit(content, frame.current, LABEL_ROOM_Y);
      const pad = sideLabelPadding(layout, first, frame.current);
      const pose =
        pad.left > 0 || pad.right > 0 ? fit(content, frame.current, LABEL_ROOM_Y, pad) : first;
      const focused = focus ? layout.stages.find((item) => item.id === focus) : undefined;
      // Reduced motion keeps the camera still while stages are stepped through.
      if (!focused || reducedMotion) return pose;
      return {
        ...pose,
        x: pose.x + (origin[0] + focused.position.x - content.x) * FOCUS_LEAN,
        y: pose.y + (origin[1] + focused.position.y - content.y) * FOCUS_LEAN,
      };
    },
    [entries, origins, reducedMotion],
  );

  /** Puts the camera where it belongs at once: first layout, resizes, reduced motion. */
  const snap = useCallback(() => {
    const { project: target, stage: focus } = destination.current;
    Object.assign(rig.current, poseFor(target, focus));
    requestFrame();
  }, [poseFor, requestFrame]);

  // ── The director ──────────────────────────────────────────────────────────
  const transition = useCallback(
    (requested: string | null, focus: string | null) => {
      const state = scene.current;
      const camera = rig.current;
      const target = requested && entries.has(requested) ? requested : null;
      const stageId = target ? focus : null;
      timeline.current?.kill();
      window.clearTimeout(veilTimer.current);
      const pose = poseFor(target, stageId);
      const level = { targetAzimuth: 0, targetPolar: 0, targetZoom: 1 };

      if (reducedMotion) {
        // A cut behind a short crossfade instead of a flight (plan §7b.5).
        const apply = () => {
          state.open = target;
          state.stage = stageId;
          state.unfold = state.recede = state.focus = target ? 1 : 0;
          state.flow = false;
          setRendered(target);
          Object.assign(camera, pose, level, { azimuth: 0, polar: 0, zoom: 1 });
          requestFrame();
          if (veil.current) veil.current.style.opacity = "1";
        };
        if (state.open === target) {
          state.stage = stageId;
          requestFrame();
          return;
        }
        const element = veil.current;
        if (element) {
          // The site's reduced-motion rule stops CSS transitions; this fade is
          // the plan's replacement for a flight, so it opts back in.
          element.style.setProperty("transition-duration", `${VEIL_MS}ms`, "important");
          element.style.opacity = "0";
        }
        veilTimer.current = window.setTimeout(apply, VEIL_MS);
        return;
      }

      const tl = gsap.timeline({ onUpdate: requestFrame });
      const current = state.open;
      if (target === null) {
        // Fold the pipeline back into its node, then bring the systems forward.
        state.flow = false;
        state.stage = null;
        tl.to(state, { unfold: 0, focus: 0, duration: 0.55, ease: "power2.in" }, 0)
          .call(() => setRendered(null), undefined, 0.55)
          .to(state, { recede: 0, duration: 0.9, ease: "power2.inOut" }, 0.2)
          .to(camera, { ...pose, ...level, duration: 1.15, ease: "power2.inOut" }, 0.1)
          .call(
            () => {
              state.open = null;
            },
            undefined,
            1.25,
          );
      } else if (current === null || current === target) {
        const unfolded = current === target && state.unfold > 0.999;
        state.open = target;
        state.stage = stageId;
        tl.call(() => setRendered(target), undefined, 0);
        if (unfolded) {
          // Only the focused stage changed.
          tl.to(camera, { ...pose, duration: 0.9, ease: "power2.inOut" }, 0);
        } else {
          // Fly to the node while the others recede; the pipeline unfolds out of it.
          state.flow = false;
          tl.to(camera, { ...pose, ...level, duration: 1.25, ease: "power2.inOut" }, 0)
            .to(state, { recede: 1, focus: 1, duration: 1, ease: "power2.inOut" }, 0)
            .to(state, { unfold: 1, duration: 1.1, ease: "power1.inOut" }, 0.35)
            .call(
              () => {
                state.flow = true;
              },
              undefined,
              1.3,
            );
        }
      } else {
        // Another project is open: fold it away first.
        state.flow = false;
        state.stage = null;
        tl.to(state, { unfold: 0, duration: 0.5, ease: "power2.in" }, 0)
          .to(state, { recede: 0, duration: 0.55, ease: "power2.inOut" }, 0.3)
          .call(
            () => {
              state.open = target;
              state.stage = stageId;
              setRendered(target);
            },
            undefined,
            0.85,
          )
          .to(camera, { ...pose, ...level, duration: 1.4, ease: "power2.inOut" }, 0.2)
          .to(state, { recede: 1, focus: 1, duration: 0.8, ease: "power2.inOut" }, 0.85)
          .to(state, { unfold: 1, duration: 1, ease: "power1.inOut" }, 1.05)
          .call(
            () => {
              state.flow = true;
            },
            undefined,
            1.9,
          );
      }
      timeline.current = tl;
      state.busyUntil = performance.now() + tl.duration() * 1000 + 250;
      requestFrame();
    },
    [entries, poseFor, reducedMotion, requestFrame],
  );

  // React → scene: the selection drives the director; the first one only places
  // the camera. A change before the canvas has been measured waits for the
  // measurement (see below): a flight planned on the placeholder frame would end
  // in the wrong place. The effect running again with the same selection (as
  // React does in development) changes nothing.
  const applied = useRef<string | null>(null);
  const flightPending = useRef(false);
  useEffect(() => {
    destination.current = { project, stage };
    const selection = `${project ?? ""}/${stage ?? ""}`;
    if (selection === applied.current) return;
    const first = applied.current === null;
    applied.current = selection;
    if (first) snap();
    else if (!measured.current) flightPending.current = true;
    else transition(project, stage);
  }, [project, stage, snap, transition]);

  useEffect(() => {
    scene.current.hovered = preview;
    scene.current.hoverStage = hoverStage;
    interact();
  }, [preview, hoverStage, interact]);

  useEffect(() => {
    const state = scene.current;
    state.motion = !reducedMotion;
    if (reducedMotion) {
      state.intro = 1;
      if (state.open) state.unfold = 1;
    }
    requestFrame();
  }, [reducedMotion, requestFrame]);

  // Stop every tween when the scene goes away. (Development mounts everything
  // twice, with a cleanup in between, so the mount sets alive again.)
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      timeline.current?.kill();
      window.clearTimeout(veilTimer.current);
    };
  }, []);

  // Measure the canvas and the panel over it (the observer reports once at the
  // start, then on every change). The camera re-frames at once; a change of
  // shape (phone turned, window narrowed) swaps the pipeline's orientation.
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const measure = () => {
      const rect = element.getBoundingClientRect();
      const over = panel.current?.getBoundingClientRect();
      let right = 0;
      let bottom = 0;
      if (over && over.width > 0 && over.height > 0) {
        // A narrow panel is a side column; a wide one is a sheet along the bottom.
        if (over.width < rect.width * 0.6) right = Math.max(0, rect.right - over.left);
        else bottom = Math.max(0, rect.bottom - over.top);
      }
      frame.current = {
        width: rect.width,
        height: rect.height,
        inset: { top: TOP_INSET, right, bottom },
      };
      measured.current = true;
      setOrientation(orientationOf(frame.current));
      snap();
      if (flightPending.current) {
        flightPending.current = false;
        transition(destination.current.project, destination.current.stage);
      }
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    if (panel.current) observer.observe(panel.current);
    return () => observer.disconnect();
  }, [panel, snap, transition]);

  // The ticker: idle frames at a low rate, the full rate while anything moves
  // (and on the full tier while packets stream). While it runs at the full rate
  // it also watches frame pacing: a full-tier device that can't keep up drops
  // to the reduced tier once; on the reduced tier the resolution steps down
  // instead. Neither steps back up during the visit.
  useEffect(() => {
    if (!ready || reducedMotion || hidden || lost) return;
    let handle = 0;
    let lastFrame = 0;
    let lastTick = 0;
    let span = 0;
    // Until the first check, frames keep coming at the full rate however long
    // they take, so even a very slow device is judged within seconds.
    let decided = false;
    const gaps: number[] = [];
    const tick = (now: number) => {
      handle = requestAnimationFrame(tick);
      const state = scene.current;
      const camera = rig.current;
      const settling =
        Math.abs(camera.azimuth - camera.targetAzimuth) +
          Math.abs(camera.polar - camera.targetPolar) +
          Math.abs(camera.zoom - camera.targetZoom) >
        1e-3;
      const busy =
        !decided ||
        now < state.busyUntil ||
        now < interactUntil.current ||
        drag.current.active ||
        settling;
      const rate = busy ? 60 : state.flow ? UNIVERSE_FLOW_FPS[tier] : UNIVERSE_IDLE_FPS[tier];
      if (rate === 60) {
        if (lastTick) {
          gaps.push(now - lastTick);
          span += now - lastTick;
        }
        lastTick = now;
      } else {
        lastTick = 0;
      }
      if (
        gaps.length >= PACING_SAMPLES ||
        (gaps.length >= PACING_MIN_SAMPLES && span >= PACING_WINDOW_MS)
      ) {
        // The median ignores the odd hitch (a shader compiling). The average,
        // without the longest gap, catches a GPU that falls behind, when the
        // browser lets most frames through quickly and then stalls for long.
        const sorted = gaps.sort((a, b) => a - b);
        const median = sorted[sorted.length >> 1]!;
        const average = (span - sorted.at(-1)!) / (sorted.length - 1);
        gaps.length = 0;
        span = 0;
        decided = true;
        if (tier === "full" && !steppedDown.current) {
          if (median > STEP_DOWN_FRAME_MS || average > STEP_DOWN_AVERAGE_MS) {
            steppedDown.current = true;
            onStepDown();
          }
        } else if (tier === "reduced" && (median > SLOW_FRAME_MS || average > SLOW_AVERAGE_MS)) {
          setSlowSteps((steps) => Math.min(steps + 1, 3));
        }
      }
      const interval = 1000 / rate;
      if (now - lastFrame >= interval - 2) {
        lastFrame = now;
        invalidate.current?.();
      }
    };
    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, [ready, reducedMotion, hidden, lost, tier, onStepDown]);

  // The first frame is on screen: play the intro, or assemble a deep-linked pipeline.
  useEffect(() => {
    if (!ready) return;
    const state = scene.current;
    state.busyUntil = performance.now() + WARM_UP_MS;
    if (reducedMotion) return;
    const tweens: gsap.core.Animation[] = [];
    if (state.intro < 1) {
      tweens.push(
        gsap.to(state, { intro: 1, duration: INTRO_SECONDS, ease: "none", onUpdate: requestFrame }),
      );
    }
    if (state.open && state.unfold < 1 && !timeline.current) {
      tweens.push(
        gsap.to(state, {
          unfold: 1,
          duration: 1.1,
          delay: 0.15,
          ease: "power1.inOut",
          onUpdate: requestFrame,
          onComplete: () => {
            state.flow = true;
          },
        }),
      );
    }
    return () => {
      for (const tween of tweens) tween.kill();
    };
  }, [ready, reducedMotion, requestFrame]);

  const created = useCallback(
    (state: RootState) => {
      invalidate.current = state.invalidate;
      state.invalidate();
      const canvas = state.gl.domElement;
      canvas.addEventListener("webglcontextlost", () => {
        if (!alive.current) return;
        setLost(true);
        onContextLost();
      });
      canvas.addEventListener("webglcontextrestored", () => {
        state.invalidate();
        requestAnimationFrame(() => {
          if (!alive.current) return;
          setLost(false);
          onContextRestored();
        });
      });
    },
    [onContextLost, onContextRestored],
  );

  // Once per scene: the renderer that replaces another after a step-down draws its
  // own first frame, and that must not count as the scene becoming ready again.
  const firstFrame = useCallback(() => {
    if (readyOnce.current) return;
    readyOnce.current = true;
    setReady(true);
    onReady();
  }, [onReady]);

  // ── Pointer: bounded orbit in the unfolded view; drags never count as clicks ──
  const pointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    drag.current = {
      active: true,
      moved: false,
      x: event.clientX,
      y: event.clientY,
      id: event.pointerId,
    };
  };

  useEffect(() => {
    const move = (event: PointerEvent) => {
      const current = drag.current;
      if (!current.active || event.pointerId !== current.id) return;
      const dx = event.clientX - current.x;
      const dy = event.clientY - current.y;
      if (!current.moved && Math.hypot(dx, dy) < DRAG_PX) return;
      current.moved = true;
      current.x = event.clientX;
      current.y = event.clientY;
      if (!scene.current.open) return;
      const camera = rig.current;
      camera.targetAzimuth = MathUtils.clamp(
        camera.targetAzimuth - dx * 0.005,
        -ORBIT_LIMITS.azimuth,
        ORBIT_LIMITS.azimuth,
      );
      camera.targetPolar = MathUtils.clamp(
        camera.targetPolar + dy * 0.004,
        -ORBIT_LIMITS.polar,
        ORBIT_LIMITS.polar,
      );
      interact();
    };
    const up = (event: PointerEvent) => {
      if (event.pointerId === drag.current.id) drag.current.active = false;
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [interact]);

  const wheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    if (!scene.current.open) return;
    const camera = rig.current;
    camera.targetZoom = MathUtils.clamp(
      camera.targetZoom * Math.exp(event.deltaY * 0.0012),
      ORBIT_LIMITS.minZoom,
      ORBIT_LIMITS.maxZoom,
    );
    interact();
  };

  const selectNode = useCallback(
    (slug: string) => {
      if (!drag.current.moved) onSelectNode(slug);
    },
    [onSelectNode],
  );
  const hoverNode = useCallback(
    (slug: string | null) => {
      if (root.current) root.current.dataset.pointer = slug ? "target" : "";
      onHoverNode(slug);
    },
    [onHoverNode],
  );
  const hoverStageFromCanvas = useCallback(
    (id: string | null) => {
      if (root.current) root.current.dataset.pointer = id ? "target" : "";
      onHoverStage(id);
    },
    [onHoverStage],
  );
  const missed = useCallback(() => {
    if (!drag.current.moved) onBackground();
  }, [onBackground]);

  const entry = rendered ? entries.get(rendered) : undefined;
  const layout = entry ? entry[orientation] : null;
  const origin = (rendered ? origins.get(rendered) : undefined) ?? ZERO;

  return (
    <div
      ref={root}
      aria-hidden="true"
      onPointerDown={pointerDown}
      onWheel={wheel}
      className="absolute inset-0 touch-none select-none data-[pointer=target]:cursor-pointer"
    >
      <div ref={veil} className="absolute inset-0 transition-opacity ease-linear">
        <Canvas
          frameloop="demand"
          flat
          dpr={dpr}
          gl={GL}
          camera={CAMERA}
          onCreated={created}
          onPointerMissed={missed}
        >
          <SceneContents
            nodes={nodes}
            tier={tier}
            reducedMotion={reducedMotion}
            rendered={rendered}
            layout={layout}
            accent={entry?.accent ?? "teal"}
            origin={origin}
            sceneRef={scene}
            rigRef={rig}
            anchorsRef={anchors}
            labelsRef={labels}
            register={register}
            onHoverNode={hoverNode}
            onSelectNode={selectNode}
            onHoverStage={hoverStageFromCanvas}
            onSelectStage={onSelectStage}
            onFirstFrame={firstFrame}
          />
        </Canvas>
        {/* Decorative copies of the labels, placed over the canvas every frame. The panel carries the real names. */}
        <div ref={labels} className="pointer-events-none absolute inset-0 overflow-hidden">
          {nodes.map((node) => {
            const active = node.slug === (project ?? preview);
            return (
              <div
                key={node.slug}
                data-label={`node:${node.slug}`}
                className="absolute top-0 left-0 opacity-0 will-change-transform"
              >
                <span
                  data-active={active}
                  data-dimmed={(project ?? preview) !== null && !active}
                  className={cn(
                    "text-text-muted data-[active=true]:text-text block font-mono text-[0.6875rem] tracking-[0.12em] whitespace-nowrap uppercase transition-[color,opacity] duration-[var(--motion-standard)] data-[dimmed=true]:opacity-50",
                    node.labelSide === "above"
                      ? "-translate-x-1/2 -translate-y-full"
                      : "-translate-x-1/2",
                  )}
                >
                  {node.label}
                </span>
              </div>
            );
          })}
          {layout?.stages.map((item) => {
            const active = item.id === stage;
            const hovered = item.id === hoverStage;
            // Each label wraps within the room it has (--label-room, set by the
            // LabelProjector). Short of room, only its number shows; the
            // focused or hovered stage always shows its name, on top.
            const named = active || hovered;
            return (
              <div
                key={`${rendered}:${item.id}`}
                data-label={`stage:${item.id}`}
                data-side={item.labelSide}
                data-room={item.labelRoom}
                className={cn(
                  "group/label absolute top-0 left-0 opacity-0 will-change-transform",
                  named && "z-10",
                )}
              >
                <span
                  data-active={active}
                  data-hovered={hovered}
                  data-dimmed={stage !== null && !active}
                  className={cn(
                    "border-border/60 bg-bg/70 text-text-muted data-[active=true]:border-accent/70 data-[active=true]:bg-bg/90 data-[active=true]:text-text data-[hovered=true]:bg-bg/90 data-[hovered=true]:text-text block w-max rounded-[0.375rem] border px-1.5 py-0.5 text-center font-mono text-[0.6875rem] leading-snug tracking-[0.06em] transition-[color,opacity,border-color] duration-[var(--motion-standard)] data-[dimmed=true]:opacity-60",
                    named
                      ? "whitespace-nowrap"
                      : "line-clamp-2 max-w-[calc(var(--label-room,14rem)-6px)] text-balance group-data-[compact=true]/label:max-w-none",
                    LABEL_PLACEMENT[item.labelSide],
                  )}
                >
                  <span className="text-text-subtle">{String(item.number).padStart(2, "0")}</span>
                  <span className={named ? undefined : "group-data-[compact=true]/label:hidden"}>
                    {" "}
                    {item.label}
                  </span>
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const ZERO: Vec3 = [0, 0, 0];
const GL = {
  antialias: true,
  alpha: false,
  stencil: false,
  powerPreference: "high-performance",
} as const;
const CAMERA = { fov: FOV, near: 0.1, far: 80, position: [0, 0, 10] as [number, number, number] };

type ContentsProps = {
  nodes: ConstellationNode[];
  tier: UniverseTier;
  reducedMotion: boolean;
  rendered: string | null;
  layout: PipelineLayout | null;
  accent: SceneAccent;
  origin: Vec3;
  sceneRef: RefObject<UniverseState>;
  rigRef: RefObject<CameraRig>;
  anchorsRef: RefObject<Map<string, { object: Object3D; local: Vector3 }>>;
  labelsRef: RefObject<HTMLDivElement | null>;
  register: LabelRegistry;
  onHoverNode: (slug: string | null) => void;
  onSelectNode: (slug: string) => void;
  onHoverStage: (id: string | null) => void;
  onSelectStage: (id: string) => void;
  onFirstFrame: () => void;
};

/**
 * Everything inside the canvas. Memoised: previews and stage focus reach the
 * scene through its state, so they never re-render the three.js tree.
 */
const SceneContents = memo(function SceneContents({
  nodes,
  tier,
  reducedMotion,
  rendered,
  layout,
  accent,
  origin,
  sceneRef,
  rigRef,
  anchorsRef,
  labelsRef,
  register,
  onHoverNode,
  onSelectNode,
  onHoverStage,
  onSelectStage,
  onFirstFrame,
}: ContentsProps) {
  const detail = SCENE_DETAIL[tier === "full" ? "full" : "reduced"];
  return (
    <>
      <color attach="background" args={["#080c12"]} />
      <fogExp2 attach="fog" args={["#080c12", 0.045]} />
      <PreviewController sceneRef={sceneRef} />
      <EmphasisController nodes={nodes} sceneRef={sceneRef} />
      <CameraController sceneRef={sceneRef} rigRef={rigRef} reducedMotion={reducedMotion} />
      <hemisphereLight args={["#c6d4e1", "#0b1119", 0.9]} />
      <directionalLight position={[-4, 5, 6]} intensity={1.6} color="#eef4f8" />
      <pointLight position={[0, 0.1, -1.3]} intensity={4} distance={5} decay={2} color="#62d6c5" />
      <Haze sceneRef={sceneRef} />
      <Dust sceneRef={sceneRef} count={tier === "full" ? 220 : 110} />
      <UniverseCore sceneRef={sceneRef} tier={tier} />
      <Connectors nodes={nodes} sceneRef={sceneRef} detail={detail} reducedMotion={reducedMotion} />
      {nodes.map((node, index) => (
        <NodeShell key={node.slug} node={node} sceneRef={sceneRef} register={register}>
          <SystemNode
            node={node}
            index={index}
            sceneRef={sceneRef}
            detail={detail}
            onHover={onHoverNode}
            onActivate={onSelectNode}
          />
        </NodeShell>
      ))}
      {rendered && layout ? (
        <Pipeline
          key={`${rendered}:${layout.orientation}`}
          layout={layout}
          accent={accent}
          origin={origin}
          sceneRef={sceneRef}
          tier={tier}
          reducedMotion={reducedMotion}
          register={register}
          onHoverStage={onHoverStage}
          onSelectStage={onSelectStage}
        />
      ) : null}
      <LabelProjector sceneRef={sceneRef} anchorsRef={anchorsRef} labelsRef={labelsRef} />
      {/* The scene counts as ready once the renderer it keeps has drawn a frame. On
          the full tier that waits for the effects, so their shaders compile while the
          static picture still covers the canvas, not in the middle of the intro. */}
      {tier === "full" ? (
        <Suspense fallback={<PlainRender />}>
          <UniverseEffects sceneRef={sceneRef} rigRef={rigRef} onFirstFrame={onFirstFrame} />
        </Suspense>
      ) : (
        <PlainRender onFirstFrame={onFirstFrame} />
      )}
    </>
  );
});

/** The open project stays emphasised; in the overview, the previewed node is. */
function PreviewController({ sceneRef }: { sceneRef: RefObject<UniverseState> }) {
  useFrame(() => {
    const state = sceneRef.current;
    state.preview = state.open ?? state.hovered;
  }, -3);
  return null;
}

/**
 * The only writer of the camera's transform: it orbits the rig's target at the
 * rig's distance, easing the visitor's bounded orbit. Also advances the shared
 * shader clock and the packet clock.
 */
function CameraController({
  sceneRef,
  rigRef,
  reducedMotion,
}: {
  sceneRef: RefObject<UniverseState>;
  rigRef: RefObject<CameraRig>;
  reducedMotion: boolean;
}) {
  useFrame(({ camera }, rawDelta) => {
    const state = sceneRef.current;
    const rig = rigRef.current;
    const delta = Math.min(rawDelta, 0.1);
    if (reducedMotion) {
      rig.azimuth = rig.targetAzimuth;
      rig.polar = rig.targetPolar;
      rig.zoom = rig.targetZoom;
    } else {
      rig.azimuth = MathUtils.damp(rig.azimuth, rig.targetAzimuth, 6, delta);
      rig.polar = MathUtils.damp(rig.polar, rig.targetPolar, 6, delta);
      rig.zoom = MathUtils.damp(rig.zoom, rig.targetZoom, 6, delta);
    }
    const radius = rig.distance * rig.zoom;
    camera.position.set(
      rig.x + radius * Math.sin(rig.azimuth) * Math.cos(rig.polar),
      rig.y + radius * Math.sin(rig.polar),
      rig.z + radius * Math.cos(rig.azimuth) * Math.cos(rig.polar),
    );
    camera.lookAt(rig.x, rig.y, rig.z);
    camera.updateMatrixWorld();
    sharedTime.value = state.time;
    if (state.flow && state.motion) state.flowTime += delta;
  }, -1);
  return null;
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** A stage label placed this frame, with its own room in pixels (-1: its row's room). */
type PlacedLabel = { element: HTMLElement; room: number };

/** Whether `px` is too little room for a name, with a gap between the thresholds so labels don't flicker. */
const short = (wasShort: boolean, px: number) =>
  wasShort ? px < FULL_ROOM_PX : px < COMPACT_ROOM_PX;

/**
 * Places the HTML labels over their objects once per frame, after every object
 * has moved and before the frame is drawn, so labels never trail the scene.
 */
function LabelProjector({
  sceneRef,
  anchorsRef,
  labelsRef,
}: {
  sceneRef: RefObject<UniverseState>;
  anchorsRef: RefObject<Map<string, { object: Object3D; local: Vector3 }>>;
  labelsRef: RefObject<HTMLDivElement | null>;
}) {
  const points = useRef<{ world: Vector3; projected: Vector3 } | null>(null);
  // Scratch kept between frames: this frame's stage labels, and the rows their
  // labels above or below their modules form.
  const placed = useRef<{ labels: PlacedLabel[]; xs: number[]; ys: number[] }>({
    labels: [],
    xs: [],
    ys: [],
  });
  const crowded = useRef(false);

  useFrame(({ camera, size }) => {
    const state = sceneRef.current;
    const container = labelsRef.current;
    if (!container) return;
    points.current ??= { world: new Vector3(), projected: new Vector3() };
    const { world, projected } = points.current;
    const { labels, xs, ys } = placed.current;
    labels.length = 0;
    xs.length = 0;
    ys.length = 0;
    // A couple of dozen elements: looking them up each frame is cheaper than tracking them.
    for (const element of container.querySelectorAll<HTMLElement>("[data-label]")) {
      const key = element.dataset.label ?? "";
      const anchor = anchorsRef.current.get(key);
      let opacity = 0;
      if (anchor) {
        anchor.object.updateWorldMatrix(true, false);
        world.copy(anchor.local).applyMatrix4(anchor.object.matrixWorld);
        projected.copy(world).project(camera);
        if (projected.z < 1 && Math.abs(projected.x) < 1.1 && Math.abs(projected.y) < 1.1) {
          let x = ((projected.x + 1) / 2) * size.width;
          const y = ((1 - projected.y) / 2) * size.height;
          if (key.startsWith("stage:")) {
            opacity = clamp01((state.unfold - 0.55) / 0.45);
            const side = (element.dataset.side ?? "below") as LabelSide;
            let room = -1;
            if (side === "right" || side === "left") {
              // A label beside its module may reach as far as the layout's room
              // for it, and no further than the edge of the canvas.
              const reach = Number(element.dataset.room ?? 0) * (side === "right" ? 1 : -1);
              projected
                .copy(world)
                .setX(world.x + reach)
                .project(camera);
              const edge = side === "right" ? size.width - LABEL_EDGE_PX - x : x - LABEL_EDGE_PX;
              room = Math.max(
                0,
                Math.min(Math.abs(((projected.x + 1) / 2) * size.width - x), edge),
              );
            } else {
              xs.push(x);
              ys.push(y);
            }
            labels.push({ element, room });
            // The focused or hovered label shows its whole name, so keep it on screen.
            const label = element.firstElementChild as HTMLElement | null;
            if (label && (label.dataset.active === "true" || label.dataset.hovered === "true")) {
              const width = label.offsetWidth;
              const start = side === "right" ? 0 : side === "left" ? -width : -width / 2;
              const min = LABEL_EDGE_PX - start;
              x = Math.min(
                Math.max(x, min),
                Math.max(min, size.width - LABEL_EDGE_PX - width - start),
              );
            }
          } else {
            const open = key === `node:${state.open}`;
            opacity = open ? 1 - state.recede : 1 - 0.8 * state.recede;
          }
          element.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        }
      }
      element.style.opacity = opacity.toFixed(3);
    }

    // A label above or below its module may be as wide as the gap between the
    // nearest two such labels in one row, so every row reads alike; a label
    // beside its module has its own room. With too little room, a label shows
    // only its number (see the markup), and when the rows are that crowded,
    // every label does.
    let nearest = Infinity;
    for (let i = 0; i < xs.length; i += 1) {
      for (let j = i + 1; j < xs.length; j += 1) {
        if (Math.abs(ys[i]! - ys[j]!) < LABEL_BAND_PX) {
          nearest = Math.min(nearest, Math.abs(xs[i]! - xs[j]!));
        }
      }
    }
    const rowRoom = Number.isFinite(nearest) ? nearest : 240;
    crowded.current = short(crowded.current, rowRoom);
    for (const { element, room } of labels) {
      const px = Math.round(room < 0 ? rowRoom : room);
      if (element.dataset.px !== String(px)) {
        element.dataset.px = String(px);
        element.style.setProperty("--label-room", `${px}px`);
      }
      const compact = crowded.current || short(element.dataset.compact === "true", px);
      if (element.dataset.compact !== String(compact)) element.dataset.compact = String(compact);
    }
  }, 1);
  return null;
}

/** The reduced tier (and the full tier while its effects load) draws the scene directly. */
function PlainRender({ onFirstFrame }: { onFirstFrame?: () => void }) {
  const drawn = useRef(false);
  useFrame(({ gl, scene, camera }) => {
    gl.render(scene, camera);
    // A frame "drawn" into a lost context never reached the screen.
    if (drawn.current || !onFirstFrame || gl.getContext().isContextLost()) return;
    drawn.current = true;
    // Reported on the next frame, once this one is on screen.
    requestAnimationFrame(() => onFirstFrame());
  }, 2);
  return null;
}
