import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import {
  BoxGeometry,
  CubicBezierCurve3,
  CylinderGeometry,
  DodecahedronGeometry,
  EdgesGeometry,
  IcosahedronGeometry,
  Matrix4,
  MeshBasicMaterial,
  OctahedronGeometry,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
  type Color,
  type Group,
  type InstancedMesh,
  type LineBasicMaterial,
  type MeshStandardMaterial,
  type ShaderMaterial,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  SIDE_LABEL_OFFSET,
  STAGE_RADIUS,
  type LabelSide,
  type LaidOutStage,
  type PipelineLayout,
} from "@/lib/universe/layout";
import type { UniverseTier } from "@/lib/universe/tier";
import type { SceneAccent, StageKind } from "@/lib/universe/types";
import { emissive, holoMaterialParameters, UNIVERSE_COLOR } from "./universe-materials";
import { PIPELINE_Z, type UniverseState } from "./universe-state";
import type { LabelRegistry } from "./universe-world";

/**
 * One project's "living architecture" (plan §7b.3): stage modules laid out
 * from its scene_config, curved paths between them, and data packets that
 * travel whole routes in stage order. A packet on an alert route turns the
 * alert colour where it leaves the main path. Only the open project's
 * pipeline exists; unmounting it disposes everything it created.
 */

const PACKET_SPEED = 0.85;
const PACKET_RADIUS = 0.042;
/** Each stage's unfold takes this share of the whole unfold; later ranks start later. */
const UNFOLD_SHARE = 0.5;

type Shape = { body: BufferGeometry; edges: BufferGeometry; rotation: [number, number, number] };

let shapes: Record<StageKind, Shape> | null = null;

/** One silhouette per stage kind, so kinds differ by shape as well as by label. */
function stageShapes(): Record<StageKind, Shape> {
  if (shapes) return shapes;
  const r = STAGE_RADIUS;
  const shape = (body: BufferGeometry, rotation: [number, number, number] = [0, 0, 0]): Shape => ({
    body,
    edges: new EdgesGeometry(body, 25),
    rotation,
  });
  const disc = (y: number) =>
    new CylinderGeometry(r * 0.86, r * 0.86, r * 0.2, 14).translate(0, y, 0);
  shapes = {
    input: shape(new TorusGeometry(r * 0.72, r * 0.17, 6, 18)),
    process: shape(new BoxGeometry(r * 1.15, r * 1.15, r * 1.15), [Math.PI / 4, Math.PI / 4, 0]),
    model: shape(new IcosahedronGeometry(r * 0.95, 0)),
    store: shape(mergeGeometries([disc(-r * 0.32), disc(0), disc(r * 0.32)]), [0.35, 0, 0]),
    gate: shape(new OctahedronGeometry(r * 1.02, 0)),
    output: shape(new DodecahedronGeometry(r * 0.88, 0)),
    tool: shape(new SphereGeometry(r * 0.62, 8, 6)),
  };
  return shapes;
}

const shared = {
  hit: new SphereGeometry(STAGE_RADIUS * 1.35, 10, 8),
  hidden: new MeshBasicMaterial({ visible: false }),
  focusRing: new TorusGeometry(STAGE_RADIUS * 1.55, 0.009, 6, 72),
  packet: new SphereGeometry(PACKET_RADIUS, 10, 8),
  dot: new SphereGeometry(0.026, 6, 5),
  dash: new CylinderGeometry(0.014, 0.014, 0.09, 6),
};

const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** Where a stage's label attaches, relative to its module: clear of it on the label's side. */
function labelAnchor(side: LabelSide) {
  const above = STAGE_RADIUS + 0.24;
  switch (side) {
    case "above":
      return new Vector3(0, above, 0);
    case "below":
      return new Vector3(0, -above, 0);
    case "right":
      return new Vector3(SIDE_LABEL_OFFSET, 0, 0);
    case "left":
      return new Vector3(-SIDE_LABEL_OFFSET, 0, 0);
  }
}

/** How far each stage has unfolded: later ranks follow the earlier ones. */
function stageProgress(unfold: number, rank: number, maxRank: number) {
  const delay = maxRank === 0 ? 0 : (rank / maxRank) * (1 - UNFOLD_SHARE);
  return easeOut(Math.min(1, Math.max(0, (unfold - delay) / UNFOLD_SHARE)));
}

export type PipelineProps = {
  layout: PipelineLayout;
  accent: SceneAccent;
  /** The open node's position: the pipeline unfolds out of it. */
  origin: readonly [number, number, number];
  sceneRef: RefObject<UniverseState>;
  tier: UniverseTier;
  reducedMotion: boolean;
  register: LabelRegistry;
  onHoverStage: (id: string | null) => void;
  onSelectStage: (id: string) => void;
};

export function Pipeline({
  layout,
  accent,
  origin,
  sceneRef,
  tier,
  reducedMotion,
  register,
  onHoverStage,
  onSelectStage,
}: PipelineProps) {
  const full = tier === "full";
  const base = accent === "periwinkle" ? UNIVERSE_COLOR.periwinkle : UNIVERSE_COLOR.teal;
  const palette = useMemo(
    () => ({
      edge: emissive(base, full ? 1.7 : 1),
      alert: emissive(UNIVERSE_COLOR.alert, full ? 1.6 : 1),
      tube: emissive(base, full ? 1.15 : 0.8),
      packet: emissive(base, full ? 2.6 : 1.1),
      packetAlert: emissive(UNIVERSE_COLOR.alert, full ? 2.4 : 1.1),
      holo: base.clone(),
      holoAlert: UNIVERSE_COLOR.alert.clone(),
    }),
    [base, full],
  );
  const maxRank = Math.max(...layout.stages.map((stage) => stage.rank));
  const alertTargets = useMemo(
    () => new Set(layout.edges.filter((edge) => edge.variant === "alert").map((edge) => edge.to)),
    [layout],
  );
  // Where each module starts: the node behind the pipeline.
  const start = useMemo(() => new Vector3(0, 0, origin[2] - PIPELINE_Z), [origin]);

  return (
    <group position={[origin[0], origin[1], PIPELINE_Z]}>
      {layout.stages.map((stage) => (
        <StageModule
          key={stage.id}
          stage={stage}
          maxRank={maxRank}
          start={start}
          alert={alertTargets.has(stage.index)}
          palette={palette}
          holo={full}
          sceneRef={sceneRef}
          register={register}
          onHoverStage={onHoverStage}
          onSelectStage={onSelectStage}
        />
      ))}
      <Paths layout={layout} palette={palette} sceneRef={sceneRef} />
      {reducedMotion ? (
        <StaticDots layout={layout} palette={palette} />
      ) : (
        <Packets layout={layout} palette={palette} sceneRef={sceneRef} />
      )}
    </group>
  );
}

type Palette = {
  edge: Color;
  alert: Color;
  tube: Color;
  packet: Color;
  packetAlert: Color;
  holo: Color;
  holoAlert: Color;
};

// ── Modules ──────────────────────────────────────────────────────────────────

function StageModule({
  stage,
  maxRank,
  start,
  alert,
  palette,
  holo,
  sceneRef,
  register,
  onHoverStage,
  onSelectStage,
}: {
  stage: LaidOutStage;
  maxRank: number;
  start: Vector3;
  alert: boolean;
  palette: Palette;
  holo: boolean;
  sceneRef: RefObject<UniverseState>;
  register: LabelRegistry;
  onHoverStage: (id: string | null) => void;
  onSelectStage: (id: string) => void;
}) {
  const group = useRef<Group>(null!);
  const spin = useRef<Group>(null!);
  const edges = useRef<LineBasicMaterial>(null!);
  const body = useRef<MeshStandardMaterial>(null!);
  const shell = useRef<ShaderMaterial>(null!);
  const ring = useRef<MeshBasicMaterial>(null!);
  const shape = stageShapes()[stage.kind];
  const edgeColor = alert ? palette.alert : palette.edge;
  const holoParameters = useMemo(
    () => holoMaterialParameters(alert ? palette.holoAlert : palette.holo, 0.85),
    [alert, palette],
  );
  const target = useMemo(
    () => new Vector3(stage.position.x, stage.position.y, stage.position.z),
    [stage.position],
  );
  const scratch = useRef<Vector3 | null>(null);

  useEffect(() => {
    register(`stage:${stage.id}`, group.current, labelAnchor(stage.labelSide));
    return () => register(`stage:${stage.id}`, null);
  }, [register, stage.id, stage.labelSide]);

  useFrame((_, rawDelta) => {
    const state = sceneRef.current;
    const progress = stageProgress(state.unfold, stage.rank, maxRank);
    scratch.current ??= new Vector3();
    group.current.position.copy(scratch.current.copy(start).lerp(target, progress));
    const focused = state.stage === stage.id;
    const hovered = state.hoverStage === stage.id;
    const pulse = state.motion
      ? Math.max(0, 1 - (state.flowTime - (state.arrivals[stage.index] ?? -10)) / 0.45)
      : 0;
    const emphasis = focused ? 1 : hovered ? 0.6 : 0;
    group.current.scale.setScalar((0.25 + 0.75 * progress) * (1 + 0.16 * emphasis));
    if (state.motion) spin.current.rotation.y += Math.min(rawDelta, 0.1) * 0.25;
    const dimmed = state.stage !== null && !focused ? 0.55 : 1;
    edges.current.opacity = (0.55 + 0.35 * emphasis + 0.3 * pulse) * dimmed * progress;
    body.current.emissiveIntensity = 0.12 + 0.5 * pulse + 0.4 * emphasis;
    if (holo) shell.current.uniforms.uOpacity!.value = (0.55 + 0.45 * emphasis) * dimmed * progress;
    ring.current.opacity = focused ? 0.9 * progress : 0;
  });

  const over = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    onHoverStage(stage.id);
  };
  const out = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    onHoverStage(null);
  };
  const click = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    // A drag that orbits the camera isn't a click.
    if (event.delta > 6) return;
    onSelectStage(stage.id);
  };

  return (
    <group ref={group} position={[start.x, start.y, start.z]}>
      <group ref={spin}>
        <group rotation={shape.rotation}>
          <mesh geometry={shape.body}>
            <meshStandardMaterial
              ref={body}
              color="#0e1822"
              emissive={alert ? UNIVERSE_COLOR.alert : UNIVERSE_COLOR.teal}
              emissiveIntensity={0.12}
              roughness={0.62}
              metalness={0.3}
            />
          </mesh>
          <lineSegments geometry={shape.edges}>
            <lineBasicMaterial
              ref={edges}
              color={edgeColor}
              toneMapped={false}
              transparent
              opacity={0}
              depthWrite={false}
            />
          </lineSegments>
          {holo ? (
            <mesh geometry={shape.body} scale={1.32}>
              <shaderMaterial ref={shell} args={[holoParameters]} />
            </mesh>
          ) : null}
        </group>
      </group>
      {/* The focused stage also gets a ring: selection never relies on colour alone. */}
      <mesh geometry={shared.focusRing}>
        <meshBasicMaterial
          ref={ring}
          color={UNIVERSE_COLOR.text}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </mesh>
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

// ── Paths ────────────────────────────────────────────────────────────────────

function curveOf(points: PipelineLayout["edges"][number]["points"]) {
  const [a, b, c, d] = points.map((point) => new Vector3(point.x, point.y, point.z)) as [
    Vector3,
    Vector3,
    Vector3,
    Vector3,
  ];
  return new CubicBezierCurve3(a, b, c, d);
}

/**
 * Solid tubes for the main and branch paths; alert paths are drawn as dashes,
 * so they differ in shape as well as colour (plan §7b.7).
 */
function Paths({
  layout,
  palette,
  sceneRef,
}: {
  layout: PipelineLayout;
  palette: Palette;
  sceneRef: RefObject<UniverseState>;
}) {
  const tubes = useRef<MeshBasicMaterial>(null!);
  const dashes = useRef<InstancedMesh>(null!);
  const dashMaterial = useRef<MeshBasicMaterial>(null!);
  const geometry = useMemo(() => {
    const solid = layout.edges
      .filter((edge) => edge.variant !== "alert")
      .map((edge) => new TubeGeometry(curveOf(edge.points), 48, 0.011, 5, false));
    return solid.length > 0 ? mergeGeometries(solid) : null;
  }, [layout]);
  const dashMatrices = useMemo(() => {
    const matrices: Matrix4[] = [];
    const up = new Vector3(0, 1, 0);
    for (const edge of layout.edges) {
      if (edge.variant !== "alert") continue;
      const curve = curveOf(edge.points);
      const count = Math.max(4, Math.round(curve.getLength() / 0.15));
      for (let index = 0; index < count; index += 1) {
        const t = (index + 0.5) / count;
        const position = curve.getPointAt(t);
        const tangent = curve.getTangentAt(t);
        const rotation = new Quaternion().setFromUnitVectors(up, tangent);
        matrices.push(new Matrix4().compose(position, rotation, new Vector3(1, 1, 1)));
      }
    }
    return matrices;
  }, [layout]);

  // Folding a pipeline away frees its tubes; R3F only disposes what JSX created.
  useEffect(() => () => geometry?.dispose(), [geometry]);

  useLayoutEffect(() => {
    dashMatrices.forEach((matrix, index) => dashes.current.setMatrixAt(index, matrix));
    dashes.current.instanceMatrix.needsUpdate = true;
  }, [dashMatrices]);

  useFrame(() => {
    const unfold = sceneRef.current.unfold;
    const shown = Math.min(1, Math.max(0, (unfold - 0.45) / 0.55));
    if (geometry) tubes.current.opacity = 0.42 * shown;
    dashMaterial.current.opacity = 0.85 * shown;
  });

  return (
    <group>
      {geometry ? (
        <mesh geometry={geometry}>
          <meshBasicMaterial
            ref={tubes}
            color={palette.tube}
            toneMapped={false}
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>
      ) : null}
      <instancedMesh
        ref={dashes}
        args={[shared.dash, undefined, Math.max(1, dashMatrices.length)]}
        count={dashMatrices.length}
      >
        <meshBasicMaterial
          ref={dashMaterial}
          color={palette.alert}
          toneMapped={false}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
}

// ── Packets ──────────────────────────────────────────────────────────────────

type RoutePlan = {
  edges: number[];
  /** Distance along the route at which each edge starts, plus the total at the end. */
  starts: number[];
  total: number;
  /** Where the route leaves the main path for an alert edge (Infinity if never). */
  alertAt: number;
};

/**
 * Packets travel whole routes, source to sink, at one speed. Most routes carry
 * several, evenly spaced; an alert route carries one, offset from the others,
 * so only some packets divert at the gate. Every arrival makes its stage pulse.
 */
function Packets({
  layout,
  palette,
  sceneRef,
}: {
  layout: PipelineLayout;
  palette: Palette;
  sceneRef: RefObject<UniverseState>;
}) {
  const mesh = useRef<InstancedMesh>(null!);
  const plan = useMemo(() => {
    const byIndex = new Map(layout.edges.map((edge, position) => [edge.index, position]));
    const curves = layout.edges.map((edge) => curveOf(edge.points));
    const lengths = curves.map((curve) => curve.getLength());
    const routes: RoutePlan[] = layout.routes.map((route) => {
      const edges = route.edges.map((index) => byIndex.get(index) ?? 0);
      const starts: number[] = [];
      let distance = 0;
      let alertAt = Infinity;
      for (const edge of edges) {
        starts.push(distance);
        if (layout.edges[edge]!.variant === "alert" && alertAt === Infinity) alertAt = distance;
        distance += lengths[edge]!;
      }
      starts.push(distance);
      return { edges, starts, total: distance, alertAt };
    });
    const packets = routes.flatMap((route, routeIndex) => {
      const alertRoute = route.alertAt !== Infinity;
      const count = alertRoute ? 1 : Math.max(2, Math.round(route.total / 1.5));
      return Array.from({ length: count }, (_, index) => ({
        route: routeIndex,
        phase: (index + (alertRoute ? 0.37 : 0)) / count,
      }));
    });
    return { curves, routes, packets };
  }, [layout]);
  const scratch = useRef<{ point: Vector3; matrix: Matrix4; alert: boolean[] } | null>(null);

  useLayoutEffect(() => {
    plan.packets.forEach((_, index) => mesh.current.setColorAt(index, palette.packet));
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  }, [plan, palette]);

  useFrame(() => {
    const state = sceneRef.current;
    scratch.current ??= {
      point: new Vector3(),
      matrix: new Matrix4(),
      alert: plan.packets.map(() => false),
    };
    const { point, matrix, alert } = scratch.current;
    let colours = false;
    plan.packets.forEach((packet, index) => {
      const route = plan.routes[packet.route]!;
      if (!state.flow || route.total === 0) {
        mesh.current.setMatrixAt(index, matrix.makeScale(0, 0, 0));
        return;
      }
      const distance = (state.flowTime * PACKET_SPEED + packet.phase * route.total) % route.total;
      let step = 0;
      while (step < route.edges.length - 1 && distance >= route.starts[step + 1]!) step += 1;
      const edge = route.edges[step]!;
      const length = route.starts[step + 1]! - route.starts[step]!;
      const t = length > 0 ? (distance - route.starts[step]!) / length : 0;
      plan.curves[edge]!.getPointAt(Math.min(1, t), point);
      // Packets fade in at the source and out at the sink.
      const fade = Math.min(1, distance / 0.25, (route.total - distance) / 0.25);
      mesh.current.setMatrixAt(index, matrix.makeScale(fade, fade, fade).setPosition(point));
      if (t > 0.94) state.arrivals[layout.edges[edge]!.to] = state.flowTime;
      const flagged = distance >= route.alertAt;
      if (flagged !== alert[index]) {
        alert[index] = flagged;
        mesh.current.setColorAt(index, flagged ? palette.packetAlert : palette.packet);
        colours = true;
      }
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    if (colours && mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={mesh}
      args={[shared.packet, undefined, Math.max(1, plan.packets.length)]}
      count={plan.packets.length}
      frustumCulled={false}
    >
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

/** With reduced motion the flow is shown as still, dotted paths (plan §7b.5). */
function StaticDots({ layout, palette }: { layout: PipelineLayout; palette: Palette }) {
  const mesh = useRef<InstancedMesh>(null!);
  // Alert paths keep their dashes; the dots mark the main and branch paths.
  const dots = useMemo(() => {
    const placed: Vector3[] = [];
    for (const edge of layout.edges) {
      if (edge.variant === "alert") continue;
      const curve = curveOf(edge.points);
      const count = Math.max(3, Math.round(curve.getLength() / 0.24));
      for (let index = 1; index < count; index += 1) placed.push(curve.getPointAt(index / count));
    }
    return placed;
  }, [layout]);

  useLayoutEffect(() => {
    const matrix = new Matrix4();
    dots.forEach((dot, index) => {
      mesh.current.setMatrixAt(index, matrix.makeTranslation(dot));
      mesh.current.setColorAt(index, palette.packet);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  }, [dots, palette]);

  return (
    <instancedMesh
      ref={mesh}
      args={[shared.dot, undefined, Math.max(1, dots.length)]}
      count={dots.length}
    >
      <meshBasicMaterial toneMapped={false} transparent opacity={0.8} />
    </instancedMesh>
  );
}
