import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type ReactNode, type RefObject } from "react";
import {
  AdditiveBlending,
  BufferGeometry,
  EdgesGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  Matrix4,
  QuadraticBezierCurve3,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type Group,
  type InstancedMesh,
  type LineBasicMaterial,
  type MeshBasicMaterial,
  type Object3D,
  type Points,
  type ShaderMaterial,
  type SpriteMaterial,
} from "three";
import { Connector, glowTexture, type SceneDetail } from "@/components/home/constellation-objects";
import { connectorPoints, labelAnchor, type ConstellationNode } from "@/lib/projects/constellation";
import type { UniverseTier } from "@/lib/universe/tier";
import { coreMaterialParameters, emissive, UNIVERSE_COLOR } from "./universe-materials";
import type { UniverseState } from "./universe-state";

/**
 * The overview: the orchestration core (a custom shader, upgraded from the
 * hero's), depth-layered dust, and shells that let the hero's project nodes
 * recede when one project unfolds.
 */

export type LabelRegistry = (key: string, object: Object3D | null, local?: Vector3) => void;

/** Seeded, so the dust lands in the same places on every visit. */
function random(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

// ── Core ─────────────────────────────────────────────────────────────────────

/**
 * A noise-displaced icosphere with a Fresnel rim and a slow internal flow,
 * inside a wireframe cage and three counter-rotating orbital rings. It stays
 * as a faint anchor while a project is unfolded.
 */
export function UniverseCore({
  sceneRef,
  tier,
}: {
  sceneRef: RefObject<UniverseState>;
  tier: UniverseTier;
}) {
  const group = useRef<Group>(null!);
  const cage = useRef<Group>(null!);
  const ringA = useRef<Group>(null!);
  const ringB = useRef<Group>(null!);
  const ringC = useRef<Group>(null!);
  const body = useRef<ShaderMaterial>(null!);
  const cageMaterial = useRef<LineBasicMaterial>(null!);
  const ringMaterialA = useRef<MeshBasicMaterial>(null!);
  const ringMaterialB = useRef<MeshBasicMaterial>(null!);
  const ringMaterialC = useRef<MeshBasicMaterial>(null!);
  const glow = useRef<SpriteMaterial>(null!);
  const full = tier === "full";

  const parameters = useMemo(
    () => coreMaterialParameters({ rim: full ? 2.1 : 1, displace: 0.045 }),
    [full],
  );
  const geometry = useMemo(
    () => ({
      body: new IcosahedronGeometry(0.34, full ? 5 : 3),
      cage: new EdgesGeometry(new IcosahedronGeometry(0.5, 1)),
      ringA: new TorusGeometry(0.72, 0.006, 6, full ? 180 : 120),
      ringB: new TorusGeometry(0.86, 0.0045, 6, full ? 200 : 128),
      ringC: new TorusGeometry(1.02, 0.0035, 6, full ? 220 : 140),
    }),
    [full],
  );
  const ringColor = useMemo(() => emissive(UNIVERSE_COLOR.teal, full ? 1.6 : 1), [full]);

  // React Three Fiber disposes the materials it created, not geometries passed in as props.
  useEffect(
    () => () => {
      for (const item of Object.values(geometry)) item.dispose();
    },
    [geometry],
  );

  useFrame(() => {
    const state = sceneRef.current;
    const t = state.time;
    const anchor = 1 - 0.6 * state.recede;
    const breathing = 1 + 0.012 * Math.sin((t / 6) * Math.PI * 2);
    group.current.scale.setScalar(breathing * (0.85 + 0.15 * state.intro));
    cage.current.rotation.set(0.35, t * 0.05, 0);
    ringA.current.rotation.set(1.22, 0.18, t * 0.05);
    ringB.current.rotation.set(1.46, -0.38, -t * 0.034);
    ringC.current.rotation.set(1.05, 0.62, t * 0.021);
    body.current.uniforms.uOpacity!.value = anchor;
    cageMaterial.current.opacity = 0.22 * anchor;
    ringMaterialA.current.opacity = 0.55 * anchor;
    ringMaterialB.current.opacity = 0.34 * anchor;
    ringMaterialC.current.opacity = 0.2 * anchor;
    glow.current.opacity = 0.5 * anchor * state.intro;
  });

  return (
    <group ref={group}>
      <mesh geometry={geometry.body}>
        <shaderMaterial ref={body} args={[parameters]} />
      </mesh>
      <group ref={cage}>
        <lineSegments geometry={geometry.cage}>
          <lineBasicMaterial
            ref={cageMaterial}
            color={UNIVERSE_COLOR.line}
            transparent
            opacity={0.22}
            depthWrite={false}
          />
        </lineSegments>
      </group>
      <group ref={ringA}>
        <mesh geometry={geometry.ringA}>
          <meshBasicMaterial
            ref={ringMaterialA}
            color={ringColor}
            toneMapped={false}
            transparent
            depthWrite={false}
          />
        </mesh>
      </group>
      <group ref={ringB}>
        <mesh geometry={geometry.ringB}>
          <meshBasicMaterial
            ref={ringMaterialB}
            color={UNIVERSE_COLOR.periwinkle}
            transparent
            depthWrite={false}
          />
        </mesh>
      </group>
      <group ref={ringC}>
        <mesh geometry={geometry.ringC}>
          <meshBasicMaterial
            ref={ringMaterialC}
            color={UNIVERSE_COLOR.line}
            transparent
            depthWrite={false}
          />
        </mesh>
      </group>
      <sprite scale={1.7}>
        <spriteMaterial
          ref={glow}
          map={glowTexture()}
          color={UNIVERSE_COLOR.teal}
          transparent
          opacity={0}
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </sprite>
    </group>
  );
}

// ── Atmosphere ───────────────────────────────────────────────────────────────

/**
 * Sparse dust in three depth layers (far, around the systems, and a few near
 * the camera), drifting slowly. The fog fades the far layer; no starfield.
 */
export function Dust({ sceneRef, count }: { sceneRef: RefObject<UniverseState>; count: number }) {
  const points = useRef<Points>(null!);
  const geometry = useMemo(() => {
    const next = random(23);
    const positions: number[] = [];
    const layers = [
      { share: 0.5, z: [-12, -4], spread: 1.6 },
      { share: 0.38, z: [-4, 2], spread: 1 },
      { share: 0.12, z: [2, 5.5], spread: 0.7 },
    ] as const;
    for (const layer of layers) {
      const total = Math.round(count * layer.share);
      for (let index = 0; index < total; index += 1) {
        const z = layer.z[0] + next() * (layer.z[1] - layer.z[0]);
        positions.push((next() * 2 - 1) * 8 * layer.spread, (next() * 2 - 1) * 5 * layer.spread, z);
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    return geometry;
  }, [count]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame(() => {
    const t = sceneRef.current.time;
    points.current.rotation.y = t * 0.006;
    points.current.position.y = Math.sin(t * 0.04) * 0.08;
  });

  return (
    <points ref={points} geometry={geometry}>
      <pointsMaterial
        map={glowTexture()}
        color={UNIVERSE_COLOR.line}
        size={0.07}
        sizeAttenuation
        transparent
        opacity={0.4}
        depthWrite={false}
      />
    </points>
  );
}

/** A faint radial haze behind the core: one large additive sprite, outside the fog. */
export function Haze({ sceneRef }: { sceneRef: RefObject<UniverseState> }) {
  const material = useRef<SpriteMaterial>(null!);
  useFrame(() => {
    const state = sceneRef.current;
    material.current.opacity = (0.05 + 0.03 * state.intro) * (1 - 0.4 * state.recede);
  });
  return (
    <sprite position={[0, -0.1, -3.5]} scale={[16, 11, 1]}>
      <spriteMaterial
        ref={material}
        map={glowTexture()}
        color={UNIVERSE_COLOR.teal}
        transparent
        opacity={0.05}
        depthWrite={false}
        blending={AdditiveBlending}
        fog={false}
      />
    </sprite>
  );
}

// ── Connectors ───────────────────────────────────────────────────────────────

/** Seconds a connector packet takes from the core to its node. */
const CONNECTOR_TRAVEL = 3.4;
const connectorPacket = new SphereGeometry(0.03, 8, 6);

/**
 * The hero's connectors, plus sparse packets travelling them from the core.
 * When a project unfolds, the network draws back into the core.
 */
export function Connectors({
  nodes,
  sceneRef,
  detail,
  reducedMotion,
}: {
  nodes: ConstellationNode[];
  sceneRef: RefObject<UniverseState>;
  detail: SceneDetail;
  reducedMotion: boolean;
}) {
  const group = useRef<Group>(null!);
  useFrame(() => {
    const recede = sceneRef.current.recede;
    group.current.visible = recede < 0.995;
    group.current.scale.setScalar(Math.max(0.001, 1 - recede));
  });
  return (
    <group ref={group}>
      {nodes.map((node, index) => (
        <Connector key={node.slug} node={node} index={index} sceneRef={sceneRef} detail={detail} />
      ))}
      {/* Reduced motion: no streaming particles (plan §7b.5). */}
      {reducedMotion ? null : <ConnectorFlow nodes={nodes} sceneRef={sceneRef} />}
    </group>
  );
}

/** One packet per connector, staggered, fading in at the core and out at the node. */
function ConnectorFlow({
  nodes,
  sceneRef,
}: {
  nodes: ConstellationNode[];
  sceneRef: RefObject<UniverseState>;
}) {
  const mesh = useRef<InstancedMesh>(null!);
  const curves = useMemo(
    () =>
      nodes.map((node) => {
        const [start, control, end] = connectorPoints(node).map(
          ([x, y, z]) => new Vector3(x, y, z),
        ) as [Vector3, Vector3, Vector3];
        return new QuadraticBezierCurve3(start, control, end);
      }),
    [nodes],
  );
  const color = useMemo(() => emissive(UNIVERSE_COLOR.teal, 1.8), []);
  const scratch = useRef<{ point: Vector3; matrix: Matrix4 } | null>(null);

  useFrame(() => {
    const state = sceneRef.current;
    scratch.current ??= { point: new Vector3(), matrix: new Matrix4() };
    const { point, matrix } = scratch.current;
    const shown = state.motion ? state.intro : 0;
    curves.forEach((curve, index) => {
      const t = (state.time / CONNECTOR_TRAVEL + index * 0.37) % 1;
      const size = Math.min(1, t / 0.12, (1 - t) / 0.12) * shown;
      curve.getPointAt(t, point);
      mesh.current.setMatrixAt(index, matrix.makeScale(size, size, size).setPosition(point));
    });
    mesh.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={mesh}
      args={[connectorPacket, undefined, Math.max(1, curves.length)]}
      count={curves.length}
      frustumCulled={false}
    >
      <meshBasicMaterial color={color} toneMapped={false} />
    </instancedMesh>
  );
}

// ── Nodes ────────────────────────────────────────────────────────────────────

/**
 * Wraps one constellation node so it can make room for an unfolded pipeline:
 * the open project's node shrinks into the pipeline's source; the others drift
 * outward and back into the fog. The hero's node inside keeps its own idle
 * motion and emphasis.
 */
export function NodeShell({
  node,
  sceneRef,
  register,
  children,
}: {
  node: ConstellationNode;
  sceneRef: RefObject<UniverseState>;
  register: LabelRegistry;
  children: ReactNode;
}) {
  const group = useRef<Group>(null!);
  const [x, y, z] = node.position;

  useEffect(() => {
    const anchor = labelAnchor(node);
    register(`node:${node.slug}`, group.current, new Vector3(anchor.x, anchor.y, z));
    return () => register(`node:${node.slug}`, null);
  }, [node, register, z]);

  useFrame(() => {
    const state = sceneRef.current;
    const recede = state.recede;
    let scale = 1;
    let offset = [0, 0, 0];
    if (state.open === node.slug) {
      scale = 1 - 0.5 * recede;
    } else if (state.open !== null || recede > 0) {
      scale = 1 - 0.3 * recede;
      offset = [x * 0.6 * recede, y * 0.6 * recede, -3 * recede];
    }
    // Scale about the node's own position rather than the world origin.
    group.current.position.set(
      x * (1 - scale) + offset[0]!,
      y * (1 - scale) + offset[1]!,
      z * (1 - scale) + offset[2]!,
    );
    group.current.scale.setScalar(scale);
  });

  return <group ref={group}>{children}</group>;
}
