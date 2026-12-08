"use client";

import { useGSAP } from "@gsap/react";
import { Canvas, useFrame, type RootState } from "@react-three/fiber";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { MathUtils, setConsoleFunction, type Group } from "three";
import {
  CAMERA_FOV,
  FRAME_CENTER,
  fitDistance,
  frameAim,
  type ConstellationNode,
} from "@/lib/projects/constellation";
import { DPR_CAP, IDLE_FPS, type SceneTier } from "@/lib/projects/scene-tier";
import {
  Connector,
  Core,
  EmphasisController,
  INTRO_SECONDS,
  Particles,
  SCENE_DETAIL,
  SystemNode,
  type SceneDetail,
  type SceneState,
} from "./constellation-objects";

/**
 * The hero's 3D "Systems Constellation" (design spec §6–§11). Loaded with
 * next/dynamic only on the landing page, after the hero text has rendered and
 * only on devices that pass the hero's capability check, so three.js never
 * delays the headline, the navigation or the calls to action.
 *
 * Rendering is on demand: a small ticker asks for frames only while the scene
 * is on screen and the tab is visible, at a low idle rate that rises while the
 * pointer moves. With reduced motion there is no idle animation at all; a frame
 * is drawn only when something changes.
 *
 * GSAP owns the DOM (the stage's opacity and scale as the hero scrolls away)
 * and two progress values (intro, exit). The scene's controller applies them
 * once per frame, so GSAP and useFrame never write the same property.
 */

gsap.registerPlugin(ScrollTrigger, useGSAP);

// React Three Fiber 9 still creates a THREE.Clock, which three.js now marks as
// deprecated. Drop that one notice from visitors' consoles; pass the rest on.
setConsoleFunction((type, message, ...params) => {
  if (type === "warn" && message.startsWith("THREE.Clock:")) return;
  console[type](message, ...params);
});

export type PointerState = {
  /** -1 (left) to 1 (right). */
  x: number;
  /** -1 (bottom) to 1 (top). */
  y: number;
  inside: boolean;
  /** performance.now() of the last move or leave, to keep a full frame rate while the rig settles. */
  movedAt: number;
};

export type ConstellationSceneProps = {
  nodes: ConstellationNode[];
  tier: SceneTier;
  reducedMotion: boolean;
  /** Pointer parallax strength, 0–1: none on touch screens or with reduced motion. */
  parallax: number;
  preview: string | null;
  pointer: RefObject<PointerState>;
  /** The scene's box in the hero: visibility and scroll target. */
  box: RefObject<HTMLDivElement | null>;
  /** The layer GSAP fades as the hero scrolls away. Never transformed: the canvas inside is measured. */
  stage: RefObject<HTMLDivElement | null>;
  /** The HTML labels, which GSAP shrinks in step with the scene. */
  labels: RefObject<HTMLDivElement | null>;
  onReady: () => void;
  onContextLost: () => void;
  onContextRestored: () => void;
  onHover: (slug: string | null) => void;
  onActivate: (slug: string) => void;
};

/** Spec §6: no more than about 6° of group rotation across the hero's scroll range. */
const EXIT_ROTATION = MathUtils.degToRad(6);
/** Spec §6: the scene shrinks from 1 to about 0.92 as the hero exits. */
const EXIT_SCALE = 0.92;
/** Spec §6: the camera rig moves at most ±0.18 × ±0.12 world units. */
const PARALLAX_X = 0.18;
const PARALLAX_Y = 0.12;
/** Spec §10 --motion-settle: back to neutral in about 650 ms; keep frames coming until then. */
const SETTLE_MS = 800;
/** Frame pacing samples before the renderer steps its resolution down. */
const PACING_SAMPLES = 90;
/** A median frame gap above this means the device cannot keep up (under ~36 fps). */
const SLOW_FRAME_MS = 28;

function initialState(count: number, reducedMotion: boolean, preview: string | null): SceneState {
  return {
    time: 0,
    intro: reducedMotion ? 1 : 0,
    exit: 0,
    motion: !reducedMotion,
    preview,
    emphasis: Array.from({ length: count }, () => ({ highlight: 0, dim: 0, flash: 0 })),
  };
}

export default function ConstellationScene({
  nodes,
  tier,
  reducedMotion,
  parallax,
  preview,
  pointer,
  box,
  stage,
  labels,
  onReady,
  onContextLost,
  onContextRestored,
  onHover,
  onActivate,
}: ConstellationSceneProps) {
  const detail = SCENE_DETAIL[tier];
  const scene = useRef<SceneState>(initialState(nodes.length, reducedMotion, preview));
  const invalidate = useRef<(() => void) | null>(null);
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(false);
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio || 1, DPR_CAP[tier]));
  const interactUntil = useRef(0);

  const requestFrame = useCallback(() => invalidate.current?.(), []);

  // React → scene: the preview and the motion preference.
  useEffect(() => {
    scene.current.preview = preview;
    interactUntil.current = performance.now() + SETTLE_MS;
    requestFrame();
  }, [preview, requestFrame]);

  useEffect(() => {
    scene.current.motion = !reducedMotion;
    if (reducedMotion) scene.current.intro = 1;
    requestFrame();
  }, [reducedMotion, requestFrame]);

  // A project added or removed while the page stays mounted.
  useEffect(() => {
    if (scene.current.emphasis.length !== nodes.length) {
      scene.current.emphasis = nodes.map(() => ({ highlight: 0, dim: 0, flash: 0 }));
      requestFrame();
    }
  }, [nodes, requestFrame]);

  // Pause while the scene is off screen or the tab is hidden. Next.js also hides
  // this page with <Activity> after a navigation; the box then stops intersecting.
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    let onScreen = false;
    const update = () => setVisible(onScreen && document.visibilityState === "visible");
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry?.isIntersecting ?? false;
      update();
    });
    observer.observe(element);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, [box]);

  // The ticker: idle frames at a low rate, full rate while the pointer moves.
  // It also watches frame pacing and lowers the resolution on a struggling device.
  useEffect(() => {
    if (!visible || reducedMotion || !ready) return;
    let handle = 0;
    let lastFrame = 0;
    let lastTick = 0;
    const gaps: number[] = [];
    const tick = (now: number) => {
      handle = requestAnimationFrame(tick);
      if (lastTick) gaps.push(now - lastTick);
      lastTick = now;
      if (gaps.length >= PACING_SAMPLES) {
        const median = gaps.sort((a, b) => a - b)[gaps.length >> 1]!;
        gaps.length = 0;
        if (median > SLOW_FRAME_MS)
          setDpr((current) => Math.max(1, Math.round(current * 7.5) / 10));
      }
      const current = pointer.current;
      const busy =
        current.inside || now - current.movedAt < SETTLE_MS || now < interactUntil.current;
      const interval = 1000 / (busy ? 60 : IDLE_FPS[tier]);
      if (now - lastFrame >= interval - 2) {
        lastFrame = now;
        invalidate.current?.();
      }
    };
    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, [visible, reducedMotion, ready, tier, pointer]);

  // The intro: pulses leave the core once the first frame is on screen. It plays
  // once; if the page is hidden part-way, it finishes rather than replaying.
  useEffect(() => {
    const state = scene.current;
    if (!ready || reducedMotion || state.intro >= 1) return;
    const tween = gsap.to(state, {
      intro: 1,
      duration: INTRO_SECONDS,
      ease: "none",
      onUpdate: requestFrame,
    });
    return () => {
      tween.kill();
      state.intro = 1;
    };
  }, [ready, reducedMotion, requestFrame]);

  // Scroll exit: the scene fades, shrinks to 0.92 and turns a few degrees as
  // the hero leaves the viewport. No pinning, no scroll hijacking. The 3D group
  // shrinks in the scene (a CSS transform on the canvas would make R3F resize
  // its drawing buffer on every scroll step); the labels shrink to match.
  useGSAP(
    () => {
      const trigger = box.current;
      const layer = stage.current;
      const text = labels.current;
      const state = scene.current;
      if (!trigger || !layer || !text || reducedMotion) return;
      gsap
        .timeline({
          scrollTrigger: { trigger, start: "top top", end: "bottom top", scrub: 0.5 },
          defaults: { ease: "none" },
        })
        .to(layer, { opacity: 0 }, 0)
        .to(text, { scale: EXIT_SCALE }, 0)
        .to(state, { exit: 1, onUpdate: requestFrame }, 0);
      return () => {
        state.exit = 0;
      };
    },
    { dependencies: [reducedMotion], revertOnUpdate: true },
  );

  const created = useCallback(
    (state: RootState) => {
      invalidate.current = state.invalidate;
      state.invalidate();
      const canvas = state.gl.domElement;
      canvas.addEventListener("webglcontextlost", () => onContextLost());
      canvas.addEventListener("webglcontextrestored", () => {
        state.invalidate();
        requestAnimationFrame(() => onContextRestored());
      });
    },
    [onContextLost, onContextRestored],
  );

  const firstFrame = useCallback(() => {
    setReady(true);
    onReady();
  }, [onReady]);

  return (
    <Canvas frameloop="demand" flat dpr={dpr} gl={GL} camera={CAMERA} onCreated={created}>
      <SceneContents
        nodes={nodes}
        sceneRef={scene}
        pointerRef={pointer}
        detail={detail}
        parallax={reducedMotion ? 0 : parallax}
        onHover={onHover}
        onActivate={onActivate}
        onFirstFrame={firstFrame}
      />
    </Canvas>
  );
}

const GL = { antialias: true, alpha: true, powerPreference: "low-power" } as const;
const CAMERA = {
  fov: CAMERA_FOV,
  near: 0.1,
  far: 60,
  position: [0, FRAME_CENTER.y, 10] as [number, number, number],
};

/**
 * Everything inside the canvas. Memoised: a new preview reaches the scene
 * through its state, so hovering never re-renders the three.js tree.
 */
const SceneContents = memo(function SceneContents({
  nodes,
  sceneRef,
  pointerRef,
  detail,
  parallax,
  onHover,
  onActivate,
  onFirstFrame,
}: {
  nodes: ConstellationNode[];
  sceneRef: RefObject<SceneState>;
  pointerRef: RefObject<PointerState>;
  detail: SceneDetail;
  parallax: number;
  onHover: (slug: string | null) => void;
  onActivate: (slug: string) => void;
  onFirstFrame: () => void;
}) {
  return (
    <>
      <EmphasisController nodes={nodes} sceneRef={sceneRef} />
      <SceneRig nodes={nodes} sceneRef={sceneRef} pointerRef={pointerRef} parallax={parallax}>
        <hemisphereLight args={["#c6d4e1", "#0b1119", 0.9]} />
        <directionalLight position={[-4, 5, 6]} intensity={1.6} color="#eef4f8" />
        <pointLight
          position={[0, 0.1, -1.3]}
          intensity={4}
          distance={5}
          decay={2}
          color="#62d6c5"
        />
        <Particles sceneRef={sceneRef} detail={detail} />
        <Core sceneRef={sceneRef} detail={detail} />
        {nodes.map((node, index) => (
          <Connector
            key={node.slug}
            node={node}
            index={index}
            sceneRef={sceneRef}
            detail={detail}
          />
        ))}
        {nodes.map((node, index) => (
          <SystemNode
            key={node.slug}
            node={node}
            index={index}
            sceneRef={sceneRef}
            detail={detail}
            onHover={onHover}
            onActivate={onActivate}
          />
        ))}
      </SceneRig>
      <FirstFrame onFrame={onFirstFrame} />
    </>
  );
});

/**
 * Frames the constellation like the poster ("meet" on the shared frame), eases
 * the camera rig towards the pointer, and turns the group as the hero exits.
 *
 * Spec §7 "Node selected": while a project is previewed from the keyboard (the
 * pointer elsewhere), the rig eases towards that node as if the pointer were on
 * it, so the scene answers focus the way it answers hover. It moves within the
 * parallax range, so it is off on touch screens and with reduced motion.
 */
function SceneRig({
  nodes,
  sceneRef,
  pointerRef,
  parallax,
  children,
}: {
  nodes: ConstellationNode[];
  sceneRef: RefObject<SceneState>;
  pointerRef: RefObject<PointerState>;
  parallax: number;
  children: ReactNode;
}) {
  const group = useRef<Group>(null!);
  const rig = useRef({ x: 0, y: 0 });
  const aims = useMemo(() => new Map(nodes.map((node) => [node.slug, frameAim(node)])), [nodes]);

  useFrame(({ camera, size }, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1);
    const current = pointerRef.current;
    const previewed = sceneRef.current.preview;
    const aim = current.inside ? current : previewed ? aims.get(previewed) : undefined;
    const targetX = aim ? aim.x * PARALLAX_X * parallax : 0;
    const targetY = aim ? aim.y * PARALLAX_Y * parallax : 0;
    rig.current.x = MathUtils.damp(rig.current.x, targetX, 5, delta);
    rig.current.y = MathUtils.damp(rig.current.y, targetY, 5, delta);
    const distance = fitDistance(size.width / size.height);
    camera.position.set(FRAME_CENTER.x + rig.current.x, FRAME_CENTER.y + rig.current.y, distance);
    camera.lookAt(FRAME_CENTER.x, FRAME_CENTER.y, 0);
    const exit = sceneRef.current.exit;
    group.current.scale.setScalar(1 - (1 - EXIT_SCALE) * exit);
    group.current.rotation.y = exit * EXIT_ROTATION;
  }, -1);

  return <group ref={group}>{children}</group>;
}

/** Reports once the first frame has been drawn, so the poster can hand over. */
function FirstFrame({ onFrame }: { onFrame: () => void }) {
  const done = useRef(false);
  useFrame(() => {
    if (done.current) return;
    done.current = true;
    requestAnimationFrame(() => onFrame());
  });
  return null;
}
