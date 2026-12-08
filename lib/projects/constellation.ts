import type { ProjectSummary } from "@/lib/content/types";
import { glyphFor, type GlyphKind } from "./glyph";

/**
 * Layout of the "Systems Constellation" hero (design spec §6), shared by the
 * three things that draw it: the static SVG poster, the 3D scene's camera, and
 * the HTML labels laid over both. All coordinates are world units on the z = 0
 * plane, y up, with the orchestration core at the origin.
 */

export type Vec3 = readonly [number, number, number];

/** Everything the poster, the scene, the labels and the preview panel need about one project. */
export type ConstellationNode = {
  slug: string;
  title: string;
  /** Short text drawn beside the node. Decorative: the HTML list carries the real names. */
  label: string;
  /** One-line descriptor for the preview panel. */
  category: string;
  /** Up to three technologies for the preview panel. */
  tags: string[];
  kind: GlyphKind;
  href: string;
  position: Vec3;
  scale: number;
  /** Labels sit above the upper nodes and below the rest, away from the core. */
  labelSide: "above" | "below";
};

/**
 * Point-down pentagon (ellipse radii 2.4 × 1.5): the voice pair on top, agents
 * and retrieval on the sides, compute infrastructure at the base. Projects fill
 * the slots in their sort order, so the first project sits at the base.
 */
export const CONSTELLATION_SLOTS: readonly { position: Vec3; scale: number }[] = [
  { position: [0, -1.5, 0.1], scale: 0.56 },
  { position: [-1.41, 1.21, 0.2], scale: 0.52 },
  { position: [1.41, 1.21, -0.25], scale: 0.54 },
  { position: [2.28, -0.46, 0.25], scale: 0.54 },
  { position: [-2.28, -0.46, -0.2], scale: 0.5 },
];

/** A node's outline radius in node units (a node is drawn at its slot's scale). */
export const NODE_RADIUS = 0.85;

/** Connectors start at the core's outer cage. */
export const CORE_RADIUS = 0.44;

/** Gap between a node's outline and its label. */
const LABEL_GAP = 0.14;

/**
 * The rectangle that frames the constellation: every node and label plus about
 * 8% margin. The poster uses it as its viewBox ("meet"), the camera backs off
 * until the same rectangle fits the canvas, and the labels are placed in
 * percentages of it, which keeps all three aligned at any size.
 */
export const CONSTELLATION_FRAME = { left: -3.35, top: 2.35, width: 6.7, height: 5 } as const;

export const FRAME_CENTER = {
  x: CONSTELLATION_FRAME.left + CONSTELLATION_FRAME.width / 2,
  y: CONSTELLATION_FRAME.top - CONSTELLATION_FRAME.height / 2,
} as const;

/** Vertical field of view of the scene's camera, in degrees (spec §6: about 34°). */
export const CAMERA_FOV = 34;

const SHORT_LABELS: Record<string, string> = {
  "agent-compute-fabric": "ACF",
  "pdf-rag": "PDF RAG",
};

export function constellationNodes(projects: ProjectSummary[]): ConstellationNode[] {
  return projects.slice(0, CONSTELLATION_SLOTS.length).map((project, index) => {
    const slot = CONSTELLATION_SLOTS[index]!;
    const tags = project.tags.length > 0 ? project.tags : project.techStack;
    return {
      slug: project.slug,
      title: project.title,
      label: SHORT_LABELS[project.slug] ?? project.title,
      category: project.category,
      tags: tags.slice(0, 3),
      kind: glyphFor(project.slug, project.capabilityGroups),
      href: `/projects/${project.slug}`,
      position: slot.position,
      scale: slot.scale,
      labelSide: slot.position[1] > 0 ? "above" : "below",
    };
  });
}

/** Where a node's label attaches: the label's bottom edge when above, its top edge when below. */
export function labelAnchor(node: Pick<ConstellationNode, "position" | "scale" | "labelSide">) {
  const [x, y] = node.position;
  const offset = NODE_RADIUS * node.scale + LABEL_GAP;
  return { x, y: node.labelSide === "above" ? y + offset : y - offset };
}

/**
 * Where a node sits in the frame, from -1 to 1 on each axis (y up), measured
 * the way the pointer is: the camera eases towards a previewed node as if the
 * pointer were on it.
 */
export function frameAim(node: Pick<ConstellationNode, "position">) {
  const [x, y] = node.position;
  const clamp = (value: number) => Math.min(1, Math.max(-1, value));
  return {
    x: clamp((x - FRAME_CENTER.x) / (CONSTELLATION_FRAME.width / 2)),
    y: clamp((y - FRAME_CENTER.y) / (CONSTELLATION_FRAME.height / 2)),
  };
}

/** A world point as percentages of the frame, from its top-left corner. */
export function framePercent(x: number, y: number) {
  return {
    left: ((x - CONSTELLATION_FRAME.left) / CONSTELLATION_FRAME.width) * 100,
    top: ((CONSTELLATION_FRAME.top - y) / CONSTELLATION_FRAME.height) * 100,
  };
}

/** The poster's viewBox: the frame in SVG units (world × 100, y down). */
export function frameViewBox() {
  const { left, top, width, height } = CONSTELLATION_FRAME;
  return `${left * 100} ${-top * 100} ${width * 100} ${height * 100}`;
}

/**
 * How far the camera sits from the z = 0 plane so that the frame just fits a
 * canvas of this aspect ratio (width / height), like SVG's "meet".
 */
export function fitDistance(aspect: number, fovDegrees = CAMERA_FOV) {
  const { width, height } = CONSTELLATION_FRAME;
  const visibleHeight = Math.max(height, width / aspect);
  return visibleHeight / 2 / Math.tan((fovDegrees * Math.PI) / 360);
}

/**
 * A connector from the core's cage to a node's outline, bowed slightly so the
 * five read as orbits rather than spokes: start, control and end points of a
 * quadratic Bézier curve.
 */
export function connectorPoints(
  node: Pick<ConstellationNode, "position" | "scale">,
): [Vec3, Vec3, Vec3] {
  const [x, y, z] = node.position;
  const length = Math.hypot(x, y);
  const ux = x / length;
  const uy = y / length;
  const end = NODE_RADIUS * node.scale;
  const start: Vec3 = [ux * CORE_RADIUS, uy * CORE_RADIUS, 0];
  const finish: Vec3 = [x - ux * end, y - uy * end, z];
  const dx = finish[0] - start[0];
  const dy = finish[1] - start[1];
  const control: Vec3 = [
    (start[0] + finish[0]) / 2 + dy * 0.18,
    (start[1] + finish[1]) / 2 - dx * 0.18,
    z / 2,
  ];
  return [start, control, finish];
}
