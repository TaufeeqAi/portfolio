"use client";

import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  EdgesGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  MathUtils,
  MeshBasicMaterial,
  Object3D,
  QuadraticBezierCurve3,
  RingGeometry,
  SRGBColorSpace,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  type Group,
  type InstancedMesh,
  type LineBasicMaterial,
  type Mesh,
  type MeshStandardMaterial,
  type Points,
  type Sprite,
} from "three";
import {
  CORE_RADIUS,
  NODE_RADIUS,
  connectorPoints,
  type ConstellationNode,
} from "@/lib/projects/constellation";
import type { GlyphKind } from "@/lib/projects/glyph";
import type { SceneTier } from "@/lib/projects/scene-tier";

/**
 * The 3D pieces of the Systems Constellation (design spec §6), built from plain
 * geometries: no models, textures or post-processing. Everything reads one
 * mutable SceneState that the scene controller and GSAP write, so each frame
 * is a handful of property writes and nothing re-renders React.
 */

/** How strongly each node is emphasised; the controller eases these every frame. */
export type Emphasis = {
  /** 1 while the node is previewed (hover, focus, or a tap). */
  highlight: number;
  /** 1 while another node is previewed. */
  dim: number;
  /** A brief brightening as the intro pulse reaches the node. */
  flash: number;
};

export type SceneState = {
  /** Seconds of idle motion. Frozen while motion is reduced, so the scene holds still. */
  time: number;
  /** 0 → 1 over the first reveal (GSAP). */
  intro: number;
  /** 0 → 1 as the hero scrolls away (GSAP). */
  exit: number;
  motion: boolean;
  preview: string | null;
  emphasis: Emphasis[];
};

export type SceneDetail = {
  particles: number;
  /** Multiplier for curve and ring tessellation. */
  segments: number;
  latticeCells: 2 | 3;
  /** Multiplier for the nodes' depth offsets: the compact scene is flatter. */
  depth: number;
};

export const SCENE_DETAIL: Record<SceneTier, SceneDetail> = {
  full: { particles: 90, segments: 1, latticeCells: 3, depth: 1 },
  reduced: { particles: 50, segments: 0.75, latticeCells: 3, depth: 1 },
  compact: { particles: 24, segments: 0.5, latticeCells: 2, depth: 0.5 },
};

/** Intro timing, in seconds: pulses leave the core in a short stagger, then each node brightens. */
export const INTRO_SECONDS = 1.3;
const INTRO_STAGGER = 0.1;
const INTRO_TRAVEL = 0.5;
const INTRO_FLASH = 0.4;
/** Idle float of each node (spec: no more than 0.025–0.04 world units). */
const FLOAT = 0.03;

const COLOR = {
  accent: new Color("#62d6c5"),
  secondary: new Color("#8da9ff"),
  text: new Color("#f2f6f8"),
  subtle: new Color("#7c8b9a"),
  line: new Color("#bed2e2"),
  bg: new Color("#080c12"),
  raised: new Color("#152230"),
};

let glow: CanvasTexture | null = null;

/** A soft round sprite, drawn once, for the core's glow, the pulses and the particles. */
export function glowTexture() {
  if (glow) return glow;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const context = canvas.getContext("2d")!;
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.22, "rgba(255,255,255,0.6)");
  gradient.addColorStop(0.55, "rgba(255,255,255,0.14)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  glow = new CanvasTexture(canvas);
  glow.colorSpace = SRGBColorSpace;
  return glow;
}

const segments = (count: number, detail: SceneDetail) =>
  Math.max(8, Math.round(count * detail.segments));

/** Dimming applies to every node's materials alike. */
const faded = (opacity: number, emphasis: Emphasis) => opacity * (1 - 0.5 * emphasis.dim);
const lit = (emphasis: Emphasis) => Math.max(emphasis.highlight, emphasis.flash);
/** Read while the emphasis list is being rebuilt for a changed set of projects. */
const REST: Emphasis = { highlight: 0, dim: 0, flash: 0 };

/** The scene state and this node's emphasis, read inside a frame callback. */
function frameState(sceneRef: RefObject<SceneState>, index: number) {
  const state = sceneRef.current;
  return { state, emphasis: state.emphasis[index] ?? REST };
}

/** Seeded so the particles land in the same places on every visit. */
function random(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

// ── Controller ───────────────────────────────────────────────────────────────

/**
 * Eases each node's emphasis towards the preview and plays the intro's
 * flashes. Runs before every other frame callback (negative priority).
 */
export function EmphasisController({
  nodes,
  sceneRef,
}: {
  nodes: ConstellationNode[];
  sceneRef: RefObject<SceneState>;
}) {
  useFrame((_, rawDelta) => {
    const state = sceneRef.current;
    const delta = Math.min(rawDelta, 0.1);
    if (state.motion) state.time += delta;
    const introSeconds = state.intro * INTRO_SECONDS;
    nodes.forEach((node, index) => {
      const emphasis = state.emphasis[index];
      if (!emphasis) return;
      const active = state.preview === node.slug;
      const highlight = active ? 1 : 0;
      const dim = state.preview !== null && !active ? 1 : 0;
      if (state.motion) {
        emphasis.highlight = MathUtils.damp(emphasis.highlight, highlight, 10, delta);
        emphasis.dim = MathUtils.damp(emphasis.dim, dim, 7, delta);
        const arrival = (introSeconds - index * INTRO_STAGGER - INTRO_TRAVEL) / INTRO_FLASH;
        emphasis.flash =
          state.intro < 1 && arrival > 0 && arrival < 1 ? Math.sin(arrival * Math.PI) * 0.7 : 0;
      } else {
        emphasis.highlight = highlight;
        emphasis.dim = dim;
        emphasis.flash = 0;
      }
    });
  }, -2);
  return null;
}

// ── Core ─────────────────────────────────────────────────────────────────────

/** Nested wireframe spheres, a glassy shell around a softly lit heart, and two orbital rings. */
export function Core({
  sceneRef,
  detail,
}: {
  sceneRef: RefObject<SceneState>;
  detail: SceneDetail;
}) {
  const group = useRef<Group>(null!);
  const cage = useRef<Group>(null!);
  const orbitA = useRef<Group>(null!);
  const orbitB = useRef<Group>(null!);
  const geometry = useMemo(
    () => ({
      outer: new EdgesGeometry(new IcosahedronGeometry(CORE_RADIUS, 1)),
      inner: new EdgesGeometry(new IcosahedronGeometry(0.34, 0)),
      shell: new SphereGeometry(0.27, segments(40, detail), segments(24, detail)),
      heart: new SphereGeometry(0.13, 24, 16),
      orbit: new TorusGeometry(0.66, 0.006, 6, segments(160, detail)),
    }),
    [detail],
  );

  useFrame(() => {
    const t = sceneRef.current.time;
    // Breathing: 1 ± 0.012 over six seconds.
    group.current.scale.setScalar(1 + 0.012 * Math.sin((t / 6) * Math.PI * 2));
    cage.current.rotation.set(0.35, t * 0.05, 0);
    // The rings precess slowly, in opposite directions.
    orbitA.current.rotation.z = -0.31 + t * 0.04;
    orbitB.current.rotation.z = 0.42 - t * 0.03;
  });

  return (
    <group ref={group}>
      <group ref={cage}>
        <lineSegments geometry={geometry.outer}>
          <lineBasicMaterial color={COLOR.line} transparent opacity={0.22} />
        </lineSegments>
        <lineSegments geometry={geometry.inner} rotation={[0.6, 0.3, 0]}>
          <lineBasicMaterial color={COLOR.accent} transparent opacity={0.3} />
        </lineSegments>
      </group>
      <mesh geometry={geometry.shell} renderOrder={1}>
        <meshStandardMaterial
          color="#101923"
          metalness={0.5}
          roughness={0.22}
          transparent
          opacity={0.45}
          depthWrite={false}
        />
      </mesh>
      {/* Drawn after the glass so the heart reads as lit from within. */}
      <mesh geometry={geometry.heart} renderOrder={2}>
        <meshBasicMaterial color={COLOR.accent} transparent depthWrite={false} />
      </mesh>
      <sprite scale={1.5}>
        <spriteMaterial
          map={glowTexture()}
          color={COLOR.accent}
          transparent
          opacity={0.55}
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </sprite>
      <group ref={orbitA}>
        <mesh geometry={geometry.orbit} rotation-x={1.29}>
          <meshBasicMaterial color={COLOR.text} transparent opacity={0.4} />
        </mesh>
      </group>
      <group ref={orbitB}>
        <mesh geometry={geometry.orbit} rotation-x={1.29}>
          <meshBasicMaterial color={COLOR.accent} transparent opacity={0.45} />
        </mesh>
      </group>
    </group>
  );
}

// ── Connectors ───────────────────────────────────────────────────────────────

/** A thin curved tube from the core to a node; a pulse travels it on hover and once at the reveal. */
export function Connector({
  node,
  index,
  sceneRef,
  detail,
}: {
  node: ConstellationNode;
  index: number;
  sceneRef: RefObject<SceneState>;
  detail: SceneDetail;
}) {
  const { curve, tube } = useMemo(() => {
    const [start, control, end] = connectorPoints(node).map(([x, y, z]) => new Vector3(x, y, z));
    const curve = new QuadraticBezierCurve3(start, control, end);
    return { curve, tube: new TubeGeometry(curve, segments(48, detail), 0.009, 5, false) };
  }, [node, detail]);
  const material = useRef<MeshBasicMaterial>(null!);
  const pulse = useRef<Sprite>(null!);
  const travel = useRef(0);

  useFrame((_, rawDelta) => {
    const { state, emphasis } = frameState(sceneRef, index);
    material.current.opacity = 0.3 + 0.45 * emphasis.highlight - 0.14 * emphasis.dim;

    let progress = -1;
    if (state.motion) {
      if (state.intro < 1) {
        progress = (state.intro * INTRO_SECONDS - index * INTRO_STAGGER) / INTRO_TRAVEL;
      } else if (emphasis.highlight > 0.5) {
        travel.current = (travel.current + Math.min(rawDelta, 0.1) / 1.1) % 1;
        progress = travel.current;
      } else {
        travel.current = 0;
      }
    }
    const visible = progress > 0 && progress < 1;
    pulse.current.visible = visible;
    if (visible) curve.getPointAt(progress, pulse.current.position);
  });

  return (
    <group>
      <mesh geometry={tube}>
        <meshBasicMaterial
          ref={material}
          color={COLOR.accent}
          transparent
          opacity={0.3}
          depthWrite={false}
        />
      </mesh>
      <sprite ref={pulse} scale={0.24} visible={false}>
        <spriteMaterial
          map={glowTexture()}
          color={COLOR.accent}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </sprite>
    </group>
  );
}

// ── Atmosphere ───────────────────────────────────────────────────────────────

/** Sparse points in a loose shell around the constellation; no starfield. */
export function Particles({
  sceneRef,
  detail,
}: {
  sceneRef: RefObject<SceneState>;
  detail: SceneDetail;
}) {
  const points = useRef<Points>(null!);
  const geometry = useMemo(() => {
    const next = random(7);
    const positions: number[] = [];
    for (let index = 0; index < detail.particles; index += 1) {
      const theta = next() * Math.PI * 2;
      const phi = Math.acos(next() * 2 - 1);
      const radius = 0.45 + next() * 0.55;
      positions.push(
        Math.sin(phi) * Math.cos(theta) * radius * 3.4,
        Math.sin(phi) * Math.sin(theta) * radius * 2.4,
        Math.cos(phi) * radius * 1.4 - 0.4,
      );
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    return geometry;
  }, [detail]);

  useFrame(() => {
    const t = sceneRef.current.time;
    points.current.rotation.y = t * 0.012;
    points.current.rotation.x = Math.sin(t * 0.05) * 0.03;
  });

  return (
    <points ref={points} geometry={geometry}>
      <pointsMaterial
        map={glowTexture()}
        color={COLOR.line}
        size={0.06}
        sizeAttenuation
        transparent
        opacity={0.5}
        depthWrite={false}
      />
    </points>
  );
}

// ── Nodes ────────────────────────────────────────────────────────────────────

type GlyphProps = { index: number; sceneRef: RefObject<SceneState>; detail: SceneDetail };

const shared = {
  disc: new CircleGeometry(NODE_RADIUS, 48),
  outline: new RingGeometry(NODE_RADIUS - 0.022, NODE_RADIUS, 72),
  hit: new SphereGeometry(NODE_RADIUS * 1.1, 12, 8),
  hidden: new MeshBasicMaterial({ visible: false }),
};

/**
 * One project in the constellation: a dark lens with a fine outline, the
 * project's glyph, and an invisible hit sphere for pointer and touch. The HTML
 * list beside the canvas is the keyboard path to the same projects.
 */
export function SystemNode({
  node,
  index,
  sceneRef,
  detail,
  onHover,
  onActivate,
}: {
  node: ConstellationNode;
  index: number;
  sceneRef: RefObject<SceneState>;
  detail: SceneDetail;
  onHover: (slug: string | null) => void;
  onActivate: (slug: string) => void;
}) {
  const group = useRef<Group>(null!);
  const outline = useRef<MeshBasicMaterial>(null!);
  const [x, y, z] = node.position;
  const depth = z * detail.depth;
  const phase = index * 1.7;

  useFrame(() => {
    const { state, emphasis } = frameState(sceneRef, index);
    const highlight = lit(emphasis);
    const float = state.motion ? Math.sin(state.time * 0.55 + phase) * FLOAT : 0;
    group.current.position.set(x, y + float, depth);
    group.current.scale.setScalar(node.scale * (1 + 0.08 * highlight));
    outline.current.color.copy(COLOR.subtle).lerp(COLOR.accent, highlight);
    outline.current.opacity = 0.5 + 0.45 * highlight - 0.2 * emphasis.dim;
  });

  const over = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    onHover(node.slug);
  };
  const out = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    onHover(null);
  };
  const click = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    onActivate(node.slug);
  };

  return (
    <group ref={group} position={[x, y, depth]} scale={node.scale}>
      <mesh geometry={shared.disc} position-z={-0.6}>
        <meshBasicMaterial color={COLOR.bg} transparent opacity={0.88} depthWrite={false} />
      </mesh>
      <mesh geometry={shared.outline}>
        <meshBasicMaterial ref={outline} color={COLOR.subtle} transparent opacity={0.5} />
      </mesh>
      <Glyph kind={node.kind} index={index} sceneRef={sceneRef} detail={detail} />
      <mesh
        geometry={shared.hit}
        material={shared.hidden}
        onPointerOver={over}
        onPointerOut={out}
        onClick={click}
      />
    </group>
  );
}

function Glyph({ kind, ...props }: GlyphProps & { kind: GlyphKind }) {
  switch (kind) {
    case "lattice":
      return <LatticeGlyph {...props} />;
    case "rings":
      return <RingsGlyph {...props} />;
    case "waves":
      return <WavesGlyph {...props} />;
    case "hub":
      return <HubGlyph {...props} />;
    case "stack":
      return <StackGlyph {...props} />;
    default:
      return <PlainGlyph {...props} />;
  }
}

/**
 * Agent Compute Fabric: microVM cells inside a wireframe containment cage. One
 * pair of cells is lit at a time (an active sandbox); the cage brightens on hover.
 */
function LatticeGlyph({ index, sceneRef, detail }: GlyphProps) {
  const count = detail.latticeCells;
  const layout = useMemo(() => {
    const pitch = count === 3 ? 0.27 : 0.36;
    const size = count === 3 ? 0.17 : 0.24;
    const offset = ((count - 1) * pitch) / 2;
    const cells: Vector3[] = [];
    for (let i = 0; i < count; i += 1)
      for (let j = 0; j < count; j += 1)
        for (let k = 0; k < count; k += 1)
          cells.push(new Vector3(i * pitch - offset, j * pitch - offset, k * pitch - offset));
    const cage = (count - 1) * pitch + size + 0.18;
    return {
      cells,
      cell: new BoxGeometry(size, size, size),
      cage: new EdgesGeometry(new BoxGeometry(cage, cage, cage)),
    };
  }, [count]);
  const instances = useRef<InstancedMesh>(null!);
  const cageMaterial = useRef<LineBasicMaterial>(null!);
  const cellMaterial = useRef<MeshStandardMaterial>(null!);
  const litCells = useRef<(Mesh | null)[]>([]);

  useLayoutEffect(() => {
    const dummy = new Object3D();
    layout.cells.forEach((position, cell) => {
      dummy.position.copy(position);
      dummy.updateMatrix();
      instances.current.setMatrixAt(cell, dummy.matrix);
    });
    instances.current.instanceMatrix.needsUpdate = true;
  }, [layout]);

  useFrame(() => {
    const { state, emphasis } = frameState(sceneRef, index);
    const highlight = lit(emphasis);
    cageMaterial.current.color.copy(COLOR.subtle).lerp(COLOR.accent, highlight);
    cageMaterial.current.opacity = faded(0.55 + 0.4 * highlight, emphasis);
    cellMaterial.current.opacity = faded(0.9, emphasis);

    const cycle = state.time / 2.6;
    const round = Math.floor(cycle);
    const total = layout.cells.length;
    const first = (round * 5 + 13) % total;
    let second = (round * 11 + 2) % total;
    if (second === first) second = (second + 1) % total;
    const envelope = state.motion ? Math.sqrt(Math.sin((cycle - round) * Math.PI)) : 1;
    const opacity = faded((0.3 + 0.55 * envelope) * (0.8 + 0.2 * highlight), emphasis);
    [first, second].forEach((cell, slot) => {
      const mesh = litCells.current[slot];
      if (!mesh) return;
      mesh.position.copy(layout.cells[cell]!);
      (mesh.material as MeshBasicMaterial).opacity = opacity;
    });
  });

  return (
    <group rotation={[0.45, -0.65, 0]}>
      <lineSegments geometry={layout.cage}>
        <lineBasicMaterial ref={cageMaterial} color={COLOR.subtle} transparent opacity={0.55} />
      </lineSegments>
      <instancedMesh ref={instances} args={[layout.cell, undefined, layout.cells.length]}>
        <meshStandardMaterial
          ref={cellMaterial}
          color={COLOR.raised}
          metalness={0.35}
          roughness={0.55}
          transparent
          opacity={0.9}
        />
      </instancedMesh>
      {[0, 1].map((slot) => (
        <mesh
          key={slot}
          ref={(mesh) => {
            litCells.current[slot] = mesh;
          }}
          geometry={layout.cell}
          scale={1.1}
        >
          <meshBasicMaterial color={COLOR.accent} transparent opacity={0.6} />
        </mesh>
      ))}
    </group>
  );
}

const RING_RADII = [0.78, 0.57, 0.36] as const;
const RING_OPACITY = [0.32, 0.55, 0.85] as const;

/** EMMA: concentric acoustic rings with a small pulse travelling around them. */
function RingsGlyph({ index, sceneRef, detail }: GlyphProps) {
  const geometry = useMemo(
    () => ({
      rings: RING_RADII.map((radius) => new TorusGeometry(radius, 0.014, 6, segments(96, detail))),
      heart: new SphereGeometry(0.13, 20, 14),
      pulse: new SphereGeometry(0.055, 14, 10),
    }),
    [detail],
  );
  const materials = useRef<(MeshBasicMaterial | null)[]>([]);
  const pulse = useRef<Mesh>(null!);
  const pulseMaterial = useRef<MeshBasicMaterial>(null!);

  useFrame(() => {
    const { state, emphasis } = frameState(sceneRef, index);
    const highlight = lit(emphasis);
    materials.current.forEach((material, ring) => {
      if (material) {
        material.opacity = faded(Math.min(1, RING_OPACITY[ring]! + 0.25 * highlight), emphasis);
      }
    });
    const angle = state.time * 0.9 + 0.8;
    pulse.current.position.set(Math.cos(angle) * RING_RADII[1], Math.sin(angle) * RING_RADII[1], 0);
    pulse.current.scale.setScalar(1 + 0.4 * highlight);
    pulseMaterial.current.opacity = faded(0.95, emphasis);
  });

  return (
    <group rotation-x={-0.4}>
      {geometry.rings.map((ring, ringIndex) => (
        <mesh key={ringIndex} geometry={ring}>
          <meshBasicMaterial
            ref={(material) => {
              materials.current[ringIndex] = material;
            }}
            color={ringIndex === 2 ? COLOR.accent : ringIndex === 1 ? COLOR.subtle : COLOR.line}
            transparent
            opacity={RING_OPACITY[ringIndex]}
          />
        </mesh>
      ))}
      <mesh geometry={geometry.heart}>
        <meshBasicMaterial color={COLOR.accent} />
      </mesh>
      <mesh ref={pulse} geometry={geometry.pulse}>
        <meshBasicMaterial ref={pulseMaterial} color={COLOR.secondary} transparent opacity={0.95} />
      </mesh>
    </group>
  );
}

/** KoyalAI: two interlocking signal bands, turning slowly like paired voice pathways. */
function WavesGlyph({ index, sceneRef, detail }: GlyphProps) {
  const geometry = useMemo(() => {
    const band = (shift: number) => {
      const points: Vector3[] = [];
      for (let step = 0; step <= 40; step += 1) {
        const u = step / 40;
        const angle = u * Math.PI * 2 * 1.25 + shift;
        points.push(new Vector3(-0.72 + u * 1.44, Math.sin(angle) * 0.26, Math.cos(angle) * 0.26));
      }
      return new TubeGeometry(new CatmullRomCurve3(points), segments(96, detail), 0.024, 6, false);
    };
    const axis = new BufferGeometry();
    axis.setAttribute("position", new Float32BufferAttribute([-0.84, 0, 0, 0.84, 0, 0], 3));
    return { a: band(0), b: band(Math.PI), axis };
  }, [detail]);
  const spin = useRef<Group>(null!);
  const bandA = useRef<MeshBasicMaterial>(null!);
  const bandB = useRef<MeshBasicMaterial>(null!);
  const axis = useRef<LineBasicMaterial>(null!);

  useFrame(() => {
    const { state, emphasis } = frameState(sceneRef, index);
    const highlight = lit(emphasis);
    spin.current.rotation.x = state.time * 0.4;
    bandA.current.opacity = faded(0.8 + 0.2 * highlight, emphasis);
    bandB.current.opacity = faded(0.7 + 0.3 * highlight, emphasis);
    axis.current.opacity = faded(0.3, emphasis);
  });

  return (
    <group rotation={[0.25, -0.35, 0]}>
      <lineSegments geometry={geometry.axis}>
        <lineBasicMaterial ref={axis} color={COLOR.subtle} transparent opacity={0.3} />
      </lineSegments>
      <group ref={spin}>
        <mesh geometry={geometry.a}>
          <meshBasicMaterial ref={bandA} color={COLOR.accent} transparent opacity={0.8} />
        </mesh>
        <mesh geometry={geometry.b}>
          <meshBasicMaterial ref={bandB} color={COLOR.secondary} transparent opacity={0.7} />
        </mesh>
      </group>
    </group>
  );
}

const TOOLS = 6;
const TOOL_ORBIT = 0.64;
const toolAngle = (tool: number) => (tool / TOOLS) * Math.PI * 2 + Math.PI / 2;

/** Iris: an agent hub wired to six tool servers; one tool is called at a time. */
function HubGlyph({ index, sceneRef, detail }: GlyphProps) {
  const geometry = useMemo(() => {
    const positions = Array.from(
      { length: TOOLS },
      (_, tool) =>
        new Vector3(
          Math.cos(toolAngle(tool)) * TOOL_ORBIT,
          Math.sin(toolAngle(tool)) * TOOL_ORBIT,
          0,
        ),
    );
    const spokes = new BufferGeometry();
    spokes.setAttribute(
      "position",
      new Float32BufferAttribute(
        positions.flatMap((point) => [0, 0, 0, point.x, point.y, point.z]),
        3,
      ),
    );
    const call = new BufferGeometry();
    call.setAttribute("position", new Float32BufferAttribute([0, 0, 0, TOOL_ORBIT, 0, 0], 3));
    return {
      positions,
      spokes,
      call,
      tool: new SphereGeometry(0.075, segments(16, detail), segments(12, detail)),
      hub: new SphereGeometry(0.19, segments(28, detail), segments(18, detail)),
    };
  }, [detail]);
  const instances = useRef<InstancedMesh>(null!);
  const ring = useRef<Group>(null!);
  const call = useRef<Group>(null!);
  const spokeMaterial = useRef<LineBasicMaterial>(null!);
  const callMaterial = useRef<LineBasicMaterial>(null!);
  const toolMaterial = useRef<MeshBasicMaterial>(null!);
  const hubMaterial = useRef<MeshStandardMaterial>(null!);
  const calling = useRef(-1);

  useLayoutEffect(() => {
    const dummy = new Object3D();
    geometry.positions.forEach((position, tool) => {
      dummy.position.copy(position);
      dummy.updateMatrix();
      instances.current.setMatrixAt(tool, dummy.matrix);
      instances.current.setColorAt(tool, COLOR.subtle);
    });
    instances.current.instanceMatrix.needsUpdate = true;
    if (instances.current.instanceColor) instances.current.instanceColor.needsUpdate = true;
    calling.current = -1;
  }, [geometry]);

  useFrame(() => {
    const { state, emphasis } = frameState(sceneRef, index);
    const highlight = lit(emphasis);
    ring.current.rotation.z = state.time * 0.15;
    const tool = Math.floor(state.time / 1.6 + 1) % TOOLS;
    if (tool !== calling.current) {
      if (calling.current >= 0) instances.current.setColorAt(calling.current, COLOR.subtle);
      instances.current.setColorAt(tool, COLOR.accent);
      if (instances.current.instanceColor) instances.current.instanceColor.needsUpdate = true;
      call.current.rotation.z = toolAngle(tool);
      calling.current = tool;
    }
    spokeMaterial.current.opacity = faded(0.4 + 0.2 * highlight, emphasis);
    callMaterial.current.opacity = faded(0.85, emphasis);
    toolMaterial.current.opacity = faded(0.95, emphasis);
    hubMaterial.current.opacity = faded(0.95, emphasis);
    hubMaterial.current.emissiveIntensity = 0.35 + 0.4 * highlight;
  });

  return (
    <group rotation-x={-0.5}>
      <group ref={ring}>
        <lineSegments geometry={geometry.spokes}>
          <lineBasicMaterial ref={spokeMaterial} color={COLOR.subtle} transparent opacity={0.4} />
        </lineSegments>
        <group ref={call}>
          <lineSegments geometry={geometry.call}>
            <lineBasicMaterial ref={callMaterial} color={COLOR.accent} transparent opacity={0.85} />
          </lineSegments>
        </group>
        <instancedMesh ref={instances} args={[geometry.tool, undefined, TOOLS]}>
          <meshBasicMaterial ref={toolMaterial} transparent opacity={0.95} />
        </instancedMesh>
      </group>
      <mesh geometry={geometry.hub}>
        <meshStandardMaterial
          ref={hubMaterial}
          color={COLOR.raised}
          emissive={COLOR.accent}
          emissiveIntensity={0.35}
          metalness={0.3}
          roughness={0.45}
          transparent
          opacity={0.95}
        />
      </mesh>
    </group>
  );
}

const INDEXED_POINTS = [
  [-0.22, 0.1],
  [0.04, -0.12],
  [0.2, 0.14],
  [-0.05, 0.2],
  [0.3, -0.08],
  [-0.3, -0.16],
] as const;

/** Multi-Agentic PDF RAG: translucent document planes with indexed points above them. */
function StackGlyph({ index, sceneRef }: GlyphProps) {
  const geometry = useMemo(() => {
    const slab = new BoxGeometry(0.98, 0.035, 0.7);
    return { slab, edges: new EdgesGeometry(slab), point: new SphereGeometry(0.04, 10, 8) };
  }, []);
  const planes = useRef<(Group | null)[]>([]);
  const slabMaterials = useRef<(MeshStandardMaterial | null)[]>([]);
  const edgeMaterials = useRef<(LineBasicMaterial | null)[]>([]);
  const instances = useRef<InstancedMesh>(null!);
  const pointMaterial = useRef<MeshBasicMaterial>(null!);
  const dummy = useRef<Object3D | null>(null);

  useFrame(() => {
    const { state, emphasis } = frameState(sceneRef, index);
    const highlight = lit(emphasis);
    const spacing = 0.26 + 0.02 * Math.sin(state.time * 0.8) + 0.03 * highlight;
    planes.current.forEach((plane, layer) => {
      if (!plane) return;
      plane.position.y = (layer - 1) * spacing;
      const top = layer === 2;
      const slab = slabMaterials.current[layer];
      const edge = edgeMaterials.current[layer];
      if (slab) slab.opacity = faded(top ? 0.7 : 0.55, emphasis);
      if (edge) edge.opacity = faded(top ? 0.75 + 0.25 * highlight : 0.4, emphasis);
    });
    const point = (dummy.current ??= new Object3D());
    INDEXED_POINTS.forEach(([px, pz], item) => {
      point.position.set(px, spacing + 0.08, pz);
      point.scale.setScalar(0.8 + 0.3 * Math.sin(state.time * 1.4 + item * 1.3));
      point.updateMatrix();
      instances.current.setMatrixAt(item, point.matrix);
    });
    instances.current.instanceMatrix.needsUpdate = true;
    pointMaterial.current.opacity = faded(0.95, emphasis);
  });

  return (
    <group rotation={[0.5, -0.55, 0]}>
      {[0, 1, 2].map((layer) => (
        <group
          key={layer}
          ref={(plane) => {
            planes.current[layer] = plane;
          }}
        >
          <mesh geometry={geometry.slab}>
            <meshStandardMaterial
              ref={(material) => {
                slabMaterials.current[layer] = material;
              }}
              color={layer === 2 ? "#17363a" : COLOR.raised}
              metalness={0.2}
              roughness={0.4}
              transparent
              opacity={0.55}
              depthWrite={false}
            />
          </mesh>
          <lineSegments geometry={geometry.edges}>
            <lineBasicMaterial
              ref={(material) => {
                edgeMaterials.current[layer] = material;
              }}
              color={layer === 2 ? COLOR.accent : COLOR.subtle}
              transparent
              opacity={0.4}
            />
          </lineSegments>
        </group>
      ))}
      <instancedMesh ref={instances} args={[geometry.point, undefined, INDEXED_POINTS.length]}>
        <meshBasicMaterial ref={pointMaterial} color={COLOR.secondary} transparent />
      </instancedMesh>
    </group>
  );
}

/** Any other project: a ring around a lit centre. */
function PlainGlyph({ index, sceneRef }: GlyphProps) {
  const geometry = useMemo(
    () => ({ ring: new TorusGeometry(0.5, 0.016, 6, 64), heart: new SphereGeometry(0.16, 20, 14) }),
    [],
  );
  const ring = useRef<MeshBasicMaterial>(null!);
  const heart = useRef<MeshBasicMaterial>(null!);
  useFrame(() => {
    const { emphasis } = frameState(sceneRef, index);
    ring.current.opacity = faded(0.6 + 0.3 * lit(emphasis), emphasis);
    heart.current.opacity = faded(0.85, emphasis);
  });
  return (
    <group>
      <mesh geometry={geometry.ring}>
        <meshBasicMaterial ref={ring} color={COLOR.subtle} transparent opacity={0.6} />
      </mesh>
      <mesh geometry={geometry.heart}>
        <meshBasicMaterial ref={heart} color={COLOR.accent} transparent opacity={0.85} />
      </mesh>
    </group>
  );
}
