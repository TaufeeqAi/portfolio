import { describe, expect, it } from "vitest";
import type { ProjectSummary } from "@/lib/content/types";
import {
  CAMERA_FOV,
  CONSTELLATION_FRAME,
  CONSTELLATION_SLOTS,
  CORE_RADIUS,
  FRAME_CENTER,
  NODE_RADIUS,
  connectorPoints,
  constellationNodes,
  fitDistance,
  framePercent,
  frameViewBox,
  labelAnchor,
} from "@/lib/projects/constellation";
import { DPR_CAP, sceneTierFor, type DeviceHints } from "@/lib/projects/scene-tier";

function project(slug: string, overrides: Partial<ProjectSummary> = {}): ProjectSummary {
  return {
    id: slug,
    slug,
    title: slug.toUpperCase(),
    category: "Category",
    tagline: "",
    summary: "",
    featured: false,
    sortOrder: 0,
    techStack: ["Python", "FastAPI", "Qdrant", "Docker"],
    tags: [],
    capabilityGroups: [],
    cover: null,
    repoUrl: null,
    demoUrl: null,
    evidencePoint: null,
    publishedAt: null,
    ...overrides,
  };
}

const FLAGSHIPS = ["agent-compute-fabric", "emma", "koyalai", "iris", "pdf-rag"].map((slug) =>
  project(slug),
);

const frame = {
  left: CONSTELLATION_FRAME.left,
  right: CONSTELLATION_FRAME.left + CONSTELLATION_FRAME.width,
  top: CONSTELLATION_FRAME.top,
  bottom: CONSTELLATION_FRAME.top - CONSTELLATION_FRAME.height,
};

describe("constellation layout", () => {
  it("fills the pentagon in sort order, with compute at the base and voice on top", () => {
    const nodes = constellationNodes(FLAGSHIPS);
    expect(nodes.map((node) => [node.slug, node.position])).toEqual([
      ["agent-compute-fabric", [0, -1.5, 0.1]],
      ["emma", [-1.41, 1.21, 0.2]],
      ["koyalai", [1.41, 1.21, -0.25]],
      ["iris", [2.28, -0.46, 0.25]],
      ["pdf-rag", [-2.28, -0.46, -0.2]],
    ]);
    expect(nodes.map((node) => node.kind)).toEqual(["lattice", "rings", "waves", "hub", "stack"]);
    expect(nodes.map((node) => node.labelSide)).toEqual([
      "below",
      "above",
      "above",
      "below",
      "below",
    ]);
  });

  it("links each node to its case study and shortens the long labels", () => {
    const nodes = constellationNodes(FLAGSHIPS);
    expect(nodes.map((node) => node.href)).toEqual(
      FLAGSHIPS.map((item) => `/projects/${item.slug}`),
    );
    expect(nodes.map((node) => node.label)).toEqual(["ACF", "EMMA", "KOYALAI", "IRIS", "PDF RAG"]);
  });

  it("previews at most three tags, preferring the curated ones", () => {
    const [curated, fallback] = constellationNodes([
      project("a", { tags: ["LangGraph", "LiveKit", "Qdrant", "FastAPI"] }),
      project("b"),
    ]);
    expect(curated?.tags).toEqual(["LangGraph", "LiveKit", "Qdrant"]);
    expect(fallback?.tags).toEqual(["Python", "FastAPI", "Qdrant"]);
  });

  it("shows no more projects than there are slots", () => {
    const many = Array.from({ length: 8 }, (_, index) => project(`p${index}`));
    expect(constellationNodes(many)).toHaveLength(CONSTELLATION_SLOTS.length);
    expect(constellationNodes([])).toEqual([]);
  });

  it("keeps every node and label inside the frame, with a margin", () => {
    const margin = 0.05 * CONSTELLATION_FRAME.width;
    for (const node of constellationNodes(FLAGSHIPS)) {
      const [x, y] = node.position;
      const radius = NODE_RADIUS * node.scale;
      expect(x - radius).toBeGreaterThan(frame.left + margin);
      expect(x + radius).toBeLessThan(frame.right - margin);
      expect(y + radius).toBeLessThan(frame.top - margin);
      expect(y - radius).toBeGreaterThan(frame.bottom + margin);
      // A label line is about 0.2 units tall at the largest size.
      const anchor = labelAnchor(node);
      if (node.labelSide === "above") expect(anchor.y + 0.2).toBeLessThan(frame.top);
      else expect(anchor.y - 0.2).toBeGreaterThan(frame.bottom);
    }
  });

  it("maps the frame to percentages and to the poster's viewBox", () => {
    expect(framePercent(frame.left, frame.top)).toEqual({ left: 0, top: 0 });
    expect(framePercent(frame.right, frame.bottom)).toEqual({ left: 100, top: 100 });
    const core = framePercent(0, 0);
    expect(core.left).toBeCloseTo(50);
    expect(core.top).toBeCloseTo(47);
    expect(frameViewBox()).toBe("-335 -235 670 500");
  });

  it("frames the same rectangle in 3D at any canvas shape, like SVG's meet", () => {
    const halfFov = (CAMERA_FOV * Math.PI) / 360;
    for (const aspect of [0.9, 1.1, CONSTELLATION_FRAME.width / CONSTELLATION_FRAME.height, 1.6]) {
      const visibleHeight = 2 * fitDistance(aspect) * Math.tan(halfFov);
      const visibleWidth = visibleHeight * aspect;
      expect(visibleHeight).toBeGreaterThanOrEqual(CONSTELLATION_FRAME.height - 1e-9);
      expect(visibleWidth).toBeGreaterThanOrEqual(CONSTELLATION_FRAME.width - 1e-9);
      // One side fits exactly: no extra room on both axes.
      const exact =
        Math.abs(visibleHeight - CONSTELLATION_FRAME.height) < 1e-9 ||
        Math.abs(visibleWidth - CONSTELLATION_FRAME.width) < 1e-9;
      expect(exact).toBe(true);
    }
    expect(FRAME_CENTER.x).toBeCloseTo(0);
  });

  it("runs each connector from the core's cage to the node's outline", () => {
    for (const node of constellationNodes(FLAGSHIPS)) {
      const [start, control, end] = connectorPoints(node);
      expect(Math.hypot(start[0], start[1])).toBeCloseTo(CORE_RADIUS);
      const [x, y] = node.position;
      expect(Math.hypot(end[0] - x, end[1] - y)).toBeCloseTo(NODE_RADIUS * node.scale);
      // The curve bows to one side of the straight line.
      const cross = (end[0] - start[0]) * (control[1] - start[1]);
      const other = (end[1] - start[1]) * (control[0] - start[0]);
      expect(Math.abs(cross - other)).toBeGreaterThan(0.01);
    }
  });
});

describe("scene tier", () => {
  const capable: DeviceHints = {
    width: 1440,
    saveData: false,
    deviceMemory: 8,
    cores: 8,
    renderer: "ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)",
  };

  it("gives capable devices a tier by viewport width", () => {
    expect(sceneTierFor(capable)).toBe("full");
    expect(sceneTierFor({ ...capable, width: 1024 })).toBe("full");
    expect(sceneTierFor({ ...capable, width: 900 })).toBe("reduced");
    expect(sceneTierFor({ ...capable, width: 412 })).toBe("compact");
    expect(sceneTierFor({ ...capable, deviceMemory: undefined, cores: undefined })).toBe("full");
  });

  it("keeps the static constellation on small, frugal or slow devices", () => {
    expect(sceneTierFor({ ...capable, width: 380 })).toBeNull();
    expect(sceneTierFor({ ...capable, saveData: true })).toBeNull();
    expect(sceneTierFor({ ...capable, deviceMemory: 1 })).toBeNull();
    expect(sceneTierFor({ ...capable, cores: 2 })).toBeNull();
  });

  it("needs hardware WebGL: none, or a software rasteriser, means static", () => {
    expect(sceneTierFor({ ...capable, renderer: null })).toBeNull();
    for (const renderer of [
      "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)",
      "llvmpipe (LLVM 15.0.7, 256 bits)",
      "Microsoft Basic Render Driver",
    ]) {
      expect(sceneTierFor({ ...capable, renderer })).toBeNull();
    }
  });

  it("caps the pixel ratio lower on tablets and phones", () => {
    expect(DPR_CAP.compact).toBeLessThan(DPR_CAP.full);
    expect(DPR_CAP.reduced).toBeLessThan(DPR_CAP.full);
  });
});
