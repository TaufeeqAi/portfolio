import type { EdgeVariant, PipelineLayoutKind, SceneConfig, StageKind } from "./types";

/**
 * Lays a validated scene_config out procedurally (plan §7b.6: admins never
 * place coordinates). The 3D pipeline, its HTML labels and the static SVG
 * diagram all draw from this one result, so they always agree.
 *
 * Stages are ranked by their longest path from a source. The main path (from
 * the first source, preferring primary edges) runs straight; branches step out
 * into lanes beside it, alert branches always on the outward side, and an input
 * that joins later sits just before the stage it feeds. Long linear pipelines
 * wrap into a boustrophedon ("snake") so they stay readable on one screen.
 * Each label then takes a side with room (see placeLabels). Units are world
 * units, y up, centred on the origin.
 */

export type Orientation = "landscape" | "portrait";
export type Point = { x: number; y: number; z: number };
/** Where a stage's label sits: above or below its module, or beside it. */
export type LabelSide = "above" | "below" | "right" | "left";

export type LaidOutStage = {
  id: string;
  label: string;
  kind: StageKind;
  /** Position in config.stages. */
  index: number;
  /** 1-based, as the side panel numbers the stages. */
  number: number;
  rank: number;
  lane: number;
  line: number;
  onMainPath: boolean;
  position: Point;
  /** Which side of the module its label sits on. */
  labelSide: LabelSide;
  /**
   * For a label beside its module: how wide it may be, in world units, before
   * it reaches the next module. Zero for labels above or below, whose width
   * depends on their neighbours in the same row.
   */
  labelRoom: number;
};

export type LaidOutEdge = {
  index: number;
  /** Indexes into the stages list. */
  from: number;
  to: number;
  variant: EdgeVariant;
  /** A cubic Bézier: start, two handles, end. */
  points: readonly [Point, Point, Point, Point];
};

/** A source-to-sink path the data packets travel, as edge indexes in order. */
export type PacketRoute = { edges: number[]; alert: boolean };

export type PipelineLayout = {
  orientation: Orientation;
  kind: PipelineLayoutKind;
  stages: LaidOutStage[];
  edges: LaidOutEdge[];
  routes: PacketRoute[];
  /** Extent of the stage centres. */
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
};

/** Visual radius of one stage module; the SVG and the 3D modules share it. */
export const STAGE_RADIUS = 0.3;

const STEP = 1.3;
const LANE = 0.95;
const LINE_GAP = 1.55;
const MAX_PER_LINE = 6;
/** Fan-out and converge layouts are usually short: they wrap only past this. */
const MAX_UNWRAPPED = 8;
const MAX_ROUTES = 24;
/** Stages nearer than this across the flow share a column, and along it a row. */
const COLUMN = 0.6;
const ROW = 0.6;
/** Distance between module centres that leaves room for one label between them. */
const LABEL_CLEARANCE = 1.2;
/** A label beside its module starts this far from the centre (the 3D anchor agrees). */
export const SIDE_LABEL_OFFSET = STAGE_RADIUS + 0.12;
/** The most room a label beside its module is given, in world units. */
const MAX_SIDE_ROOM = 2.2;

type Vec2 = { x: number; y: number };

export function layoutPipeline(
  config: SceneConfig,
  orientation: Orientation = "landscape",
): PipelineLayout {
  const kind = config.layout ?? "linear";
  const count = config.stages.length;
  const indexOf = new Map(config.stages.map((stage, index) => [stage.id, index]));
  const edges = config.edges
    .map((edge, index) => ({
      index,
      from: indexOf.get(edge.from) ?? -1,
      to: indexOf.get(edge.to) ?? -1,
      variant: edge.variant ?? "primary",
    }))
    .filter((edge) => edge.from >= 0 && edge.to >= 0 && edge.from !== edge.to);
  const outgoing = Array.from({ length: count }, () => [] as typeof edges);
  const incoming = Array.from({ length: count }, () => [] as typeof edges);
  for (const edge of edges) {
    outgoing[edge.from]!.push(edge);
    incoming[edge.to]!.push(edge);
  }

  // Ranks: longest path from any source, in a stable topological order.
  const order = topologicalOrder(count, incoming, outgoing);
  const rank = new Array<number>(count).fill(0);
  for (const node of order) {
    for (const edge of outgoing[node]!) rank[edge.to] = Math.max(rank[edge.to]!, rank[node]! + 1);
  }

  // The main path: from the first source, follow primary edges to the earliest-listed stage.
  const onMain = new Array<boolean>(count).fill(false);
  let current = order.find((node) => incoming[node]!.length === 0) ?? 0;
  for (let guard = 0; guard <= count; guard += 1) {
    onMain[current] = true;
    const options = outgoing[current]!;
    if (options.length === 0) break;
    const preference = (variant: EdgeVariant) =>
      variant === "primary" ? 0 : variant === "branch" ? 1 : 2;
    const next = [...options].sort(
      (a, b) => preference(a.variant) - preference(b.variant) || a.to - b.to,
    )[0]!;
    if (onMain[next.to]) break;
    current = next.to;
  }

  // An input that joins the main path later sits just before the stage it feeds,
  // so its edge stays short instead of passing every stage in between.
  for (const node of [...order].reverse()) {
    if (onMain[node] || outgoing[node]!.length === 0) continue;
    const latest = Math.min(...outgoing[node]!.map((edge) => rank[edge.to]!)) - 1;
    if (latest > rank[node]!) rank[node] = latest;
  }

  // Lanes: the main path runs along lane 0; other stages step out beside it.
  const lane = new Array<number>(count).fill(0);
  const maxRank = Math.max(0, ...rank);
  for (let level = 0; level <= maxRank; level += 1) {
    const inRank = order.filter((node) => rank[node] === level).sort((a, b) => a - b);
    const occupied = new Set<number>(inRank.some((node) => onMain[node]) ? [0] : []);
    let alternate = 0;
    for (const node of inRank) {
      if (onMain[node]) continue;
      const from = incoming[node]!;
      const sidePredecessor = from.find((edge) => lane[edge.from] !== 0);
      let side: 1 | -1;
      let start = 1;
      if (from.some((edge) => edge.variant === "alert")) {
        side = 1;
      } else if (sidePredecessor) {
        side = lane[sidePredecessor.from]! > 0 ? 1 : -1;
        start = Math.abs(lane[sidePredecessor.from]!);
      } else if (from.some((edge) => edge.variant === "branch")) {
        side = -1;
      } else {
        side = alternate % 2 === 0 ? -1 : 1;
        alternate += 1;
      }
      let candidate = side * start;
      while (occupied.has(candidate)) candidate += side;
      lane[node] = candidate;
      occupied.add(candidate);
    }
  }

  const positions =
    kind === "radial"
      ? radialPositions(count, rank, lane)
      : linePositions(kind, orientation, count, rank, lane, maxRank);

  const stages: LaidOutStage[] = config.stages.map((stage, index) => ({
    id: stage.id,
    label: stage.label,
    kind: stage.kind,
    index,
    number: index + 1,
    rank: rank[index]!,
    lane: lane[index]!,
    line: positions.line[index]!,
    onMainPath: onMain[index]!,
    position: {
      ...positions.point[index]!,
      z: 0.22 * Math.sin(rank[index]! * 1.3 + 0.4) + (lane[index] !== 0 ? 0.18 : 0),
    },
    labelSide: "below",
    labelRoom: 0,
  }));

  // Centre the stage centres on the origin.
  const xs = stages.map((stage) => stage.position.x);
  const ys = stages.map((stage) => stage.position.y);
  const offset = {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2,
  };
  for (const stage of stages) {
    stage.position.x = round(stage.position.x - offset.x);
    stage.position.y = round(stage.position.y - offset.y);
    stage.position.z = round(stage.position.z);
  }
  // Portrait labels all sit below their modules, where the flow leaves room.
  if (orientation === "landscape" && kind !== "radial") placeLabels(stages);

  const laidEdges: LaidOutEdge[] = edges.map((edge) => {
    const a = stages[edge.from]!;
    const b = stages[edge.to]!;
    const dirA = positions.flow(edge.from);
    const dirB = positions.flow(edge.to);
    const distance = Math.hypot(b.position.x - a.position.x, b.position.y - a.position.y);
    let handle = clamp(distance * 0.45, 0.35, 1.1);
    if (a.line !== b.line) handle = Math.max(handle, 0.9);
    return {
      index: edge.index,
      from: edge.from,
      to: edge.to,
      variant: edge.variant,
      points: [
        { ...a.position },
        {
          x: round(a.position.x + dirA.x * handle),
          y: round(a.position.y + dirA.y * handle),
          z: a.position.z,
        },
        {
          x: round(b.position.x - dirB.x * handle),
          y: round(b.position.y - dirB.y * handle),
          z: b.position.z,
        },
        { ...b.position },
      ],
    };
  });

  return {
    orientation,
    kind,
    stages,
    edges: laidEdges,
    routes: packetRoutes(count, laidEdges),
    bounds: {
      minX: Math.min(...stages.map((stage) => stage.position.x)),
      maxX: Math.max(...stages.map((stage) => stage.position.x)),
      minY: Math.min(...stages.map((stage) => stage.position.y)),
      maxY: Math.max(...stages.map((stage) => stage.position.y)),
    },
  };
}

/**
 * Gives each landscape label a side with room. A label goes on its lane's
 * outward side (above for lanes above the main path, below otherwise), unless
 * a module in the same column is too close there and the other side is free.
 * Where two labels would face each other across one gap, one moves to its
 * free side. A stage boxed in above and below (one of a stack of parallel
 * stages) gets its label beside it, towards the side with more room, and a
 * label above or below never hangs into a row that such a label runs along.
 */
function placeLabels(stages: LaidOutStage[]) {
  /** Distance to the nearest module centre in the same column, above (1) or below (-1). */
  const vertical = (stage: LaidOutStage, direction: 1 | -1) => {
    let nearest = Infinity;
    for (const other of stages) {
      if (other === stage || Math.abs(other.position.x - stage.position.x) >= COLUMN) continue;
      const distance = (other.position.y - stage.position.y) * direction;
      if (distance > 0) nearest = Math.min(nearest, distance);
    }
    return nearest;
  };
  /** Distance to the nearest module centre in the same row, right (1) or left (-1). */
  const horizontal = (stage: LaidOutStage, direction: 1 | -1) => {
    let nearest = Infinity;
    for (const other of stages) {
      if (other === stage || Math.abs(other.position.y - stage.position.y) >= ROW) continue;
      const distance = (other.position.x - stage.position.x) * direction;
      if (distance > 0) nearest = Math.min(nearest, distance);
    }
    return nearest;
  };
  const beside = (stage: LaidOutStage) => {
    const right = horizontal(stage, 1);
    const left = horizontal(stage, -1);
    // Right, the way the flow reads, unless the left has clearly more room.
    stage.labelSide = left > right + 0.01 ? "left" : "right";
    const room = Math.max(left, right) - STAGE_RADIUS - SIDE_LABEL_OFFSET - 0.08;
    stage.labelRoom = round(Math.min(MAX_SIDE_ROOM, room));
  };

  for (const stage of stages) {
    const preferred = stage.lane > 0 ? "above" : "below";
    const other = preferred === "above" ? "below" : "above";
    const room = { above: vertical(stage, 1), below: vertical(stage, -1) };
    if (room[preferred] >= LABEL_CLEARANCE) stage.labelSide = preferred;
    else if (room[other] >= LABEL_CLEARANCE) stage.labelSide = other;
    else beside(stage);
  }

  // Two labels facing each other across one gap: one of them moves to its free
  // side. A label moves at most once this way; if neither can, the upper one
  // goes beside its module.
  const moved = new Set<LaidOutStage>();
  for (let pass = 0; pass < stages.length; pass += 1) {
    let changed = false;
    for (const upper of stages) {
      if (upper.labelSide !== "below") continue;
      const gap = vertical(upper, -1);
      if (gap >= 2 * LABEL_CLEARANCE) continue;
      const lower = stages.find(
        (stage) =>
          stage.labelSide === "above" &&
          Math.abs(stage.position.x - upper.position.x) < COLUMN &&
          Math.abs(upper.position.y - stage.position.y - gap) < 1e-6,
      );
      if (!lower) continue;
      if (!moved.has(upper) && vertical(upper, 1) >= LABEL_CLEARANCE) {
        upper.labelSide = "above";
        moved.add(upper);
      } else if (!moved.has(lower) && vertical(lower, -1) >= LABEL_CLEARANCE) {
        lower.labelSide = "below";
        moved.add(lower);
      } else {
        beside(upper);
      }
      changed = true;
    }
    if (!changed) break;
  }

  /** Whether a label on `side` would hang into a row where a label beside its module runs past. */
  const crossed = (stage: LaidOutStage, side: "above" | "below") =>
    stages.some((other) => {
      if (other.labelSide !== "right" && other.labelSide !== "left") return false;
      const gap = (other.position.y - stage.position.y) * (side === "above" ? 1 : -1);
      if (gap <= 0 || gap >= LABEL_CLEARANCE) return false;
      const direction = other.labelSide === "right" ? 1 : -1;
      const start = other.position.x + direction * SIDE_LABEL_OFFSET;
      const end = start + direction * other.labelRoom;
      return (
        stage.position.x > Math.min(start, end) - COLUMN &&
        stage.position.x < Math.max(start, end) + COLUMN
      );
    });
  for (const stage of stages) {
    if (stage.labelSide !== "above" && stage.labelSide !== "below") continue;
    if (!crossed(stage, stage.labelSide)) continue;
    const other = stage.labelSide === "above" ? "below" : "above";
    if (vertical(stage, other === "above" ? 1 : -1) >= LABEL_CLEARANCE && !crossed(stage, other)) {
      stage.labelSide = other;
    } else {
      beside(stage);
    }
  }
}

/** Kahn's algorithm, always taking the earliest-listed ready stage, so ties keep config order. */
function topologicalOrder(
  count: number,
  incoming: { from: number }[][],
  outgoing: { to: number }[][],
): number[] {
  const remaining = incoming.map((list) => list.length);
  const ready = remaining.flatMap((value, index) => (value === 0 ? [index] : []));
  const order: number[] = [];
  while (ready.length > 0) {
    ready.sort((a, b) => a - b);
    const node = ready.shift()!;
    order.push(node);
    for (const edge of outgoing[node]!) {
      remaining[edge.to] = remaining[edge.to]! - 1;
      if (remaining[edge.to] === 0) ready.push(edge.to);
    }
  }
  // A cycle (never valid) would leave stages out; keep them, in config order.
  for (let index = 0; index < count; index += 1) if (!order.includes(index)) order.push(index);
  return order;
}

/**
 * Linear, fan-out and converge layouts: ranks advance along the flow; long
 * pipelines wrap into lines that alternate direction. In landscape the flow
 * runs left to right and positive lanes point up; in portrait it runs down the
 * screen and positive lanes point left (outward from the first line).
 */
function linePositions(
  kind: PipelineLayoutKind,
  orientation: Orientation,
  count: number,
  rank: number[],
  lane: number[],
  maxRank: number,
) {
  const ranks = maxRank + 1;
  const wraps = kind === "linear" ? ranks > MAX_PER_LINE : ranks > MAX_UNWRAPPED;
  const lines = wraps ? Math.ceil(ranks / MAX_PER_LINE) : 1;
  const perLine = Math.ceil(ranks / lines);
  const lineOf = (level: number) => Math.floor(level / perLine);
  const columnOf = (level: number) => {
    const line = lineOf(level);
    const position = level % perLine;
    return line % 2 === 0 ? position : perLine - 1 - position;
  };

  // Across-axis offset of each line, leaving room for the lanes that face each other.
  const maxPositive = new Array<number>(lines).fill(0);
  const maxNegative = new Array<number>(lines).fill(0);
  for (let index = 0; index < count; index += 1) {
    const line = lineOf(rank[index]!);
    maxPositive[line] = Math.max(maxPositive[line]!, lane[index]!);
    maxNegative[line] = Math.max(maxNegative[line]!, -lane[index]!);
  }
  const lineAcross = [0];
  for (let line = 1; line < lines; line += 1) {
    lineAcross.push(
      lineAcross[line - 1]! - (LINE_GAP + LANE * (maxNegative[line - 1]! + maxPositive[line]!)),
    );
  }

  const line = rank.map(lineOf);
  const point = rank.map((level, index) => {
    const along = (columnOf(level) - (perLine - 1) / 2) * STEP;
    const across = lineAcross[lineOf(level)]! + lane[index]! * LANE;
    return orientation === "landscape" ? { x: along, y: across } : { x: -across, y: -along };
  });
  const flow = (index: number): Vec2 => {
    const forward = line[index]! % 2 === 0 ? 1 : -1;
    return orientation === "landscape" ? { x: forward, y: 0 } : { x: 0, y: -forward };
  };
  return { line, point, flow };
}

/** Radial: the pipeline spirals out from the centre, clockwise from the top. */
function radialPositions(count: number, rank: number[], lane: number[]) {
  const maxRank = Math.max(1, ...rank);
  const sweep = Math.min(Math.PI * 1.6, 0.75 * (maxRank + 1));
  const angleOf = (index: number) => Math.PI / 2 - (rank[index]! / maxRank) * sweep;
  const radiusOf = (index: number) => 0.9 + rank[index]! * 0.42 + lane[index]! * 0.55;
  const point = Array.from({ length: count }, (_, index) => ({
    x: Math.cos(angleOf(index)) * radiusOf(index),
    y: Math.sin(angleOf(index)) * radiusOf(index),
  }));
  const flow = (index: number): Vec2 => {
    const angle = angleOf(index);
    return { x: Math.sin(angle), y: -Math.cos(angle) };
  };
  return { line: new Array<number>(count).fill(0), point, flow };
}

/** Every source-to-sink path (capped), so packets can travel whole routes in stage order. */
function packetRoutes(count: number, edges: LaidOutEdge[]): PacketRoute[] {
  const outgoing = Array.from({ length: count }, () => [] as LaidOutEdge[]);
  const hasIncoming = new Array<boolean>(count).fill(false);
  for (const edge of edges) {
    outgoing[edge.from]!.push(edge);
    hasIncoming[edge.to] = true;
  }
  const routes: PacketRoute[] = [];
  const walk = (node: number, path: LaidOutEdge[]) => {
    if (routes.length >= MAX_ROUTES || path.length > count) return;
    const next = outgoing[node]!;
    if (next.length === 0) {
      if (path.length > 0) {
        routes.push({
          edges: path.map((edge) => edge.index),
          alert: path.some((edge) => edge.variant === "alert"),
        });
      }
      return;
    }
    for (const edge of next) walk(edge.to, [...path, edge]);
  };
  for (let node = 0; node < count; node += 1) if (!hasIncoming[node]) walk(node, []);
  return routes;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function round(value: number) {
  return Math.round(value * 1000) / 1000;
}

/** The point at `t` on a cubic Bézier given by four control points. */
export function bezierPoint(points: readonly [Point, Point, Point, Point], t: number): Point {
  const [a, b, c, d] = points;
  const u = 1 - t;
  const w0 = u * u * u;
  const w1 = 3 * u * u * t;
  const w2 = 3 * u * t * t;
  const w3 = t * t * t;
  return {
    x: a.x * w0 + b.x * w1 + c.x * w2 + d.x * w3,
    y: a.y * w0 + b.y * w1 + c.y * w2 + d.y * w3,
    z: a.z * w0 + b.z * w1 + c.z * w2 + d.z * w3,
  };
}
