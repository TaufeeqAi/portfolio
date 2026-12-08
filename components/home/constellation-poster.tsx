import {
  CORE_RADIUS,
  NODE_RADIUS,
  connectorPoints,
  frameViewBox,
  type ConstellationNode,
} from "@/lib/projects/constellation";
import { INTRO, introAt } from "@/lib/motion";
import { GlyphShapes } from "@/components/projects/project-glyph";

/**
 * Static "Systems Constellation" (design spec §6, §11): what the hero shows
 * before the 3D scene loads, and instead of it without WebGL, on a lost
 * context, on small or low-powered devices, and without JavaScript.
 *
 * It draws the same layout as the scene (lib/projects/constellation.ts) in
 * SVG units of world × 100 with y flipped, so the two line up when the scene
 * fades in over it. Decorative: the labels and project links are HTML.
 *
 * In the hero it also carries the scene's intro (spec §10): the core, then the
 * connectors drawing outwards, then the nodes in a short stagger. The classes
 * only animate inside the hero's IntroScope, so /universe shows it still.
 */
function svgPoint([x, y]: readonly number[]): [number, number] {
  return [x! * 100, -y! * 100];
}

export function ConstellationPoster({ nodes }: { nodes: ConstellationNode[] }) {
  return (
    <svg
      viewBox={frameViewBox()}
      aria-hidden="true"
      focusable="false"
      className="absolute inset-0 size-full"
    >
      {/* connectors: gentle arcs from the core to each node */}
      {nodes.map((node, index) => {
        const [from, via, to] = connectorPoints(node);
        const start = svgPoint(from);
        const control = svgPoint(via);
        const end = svgPoint(to);
        return (
          <path
            key={`link-${node.slug}`}
            d={`M${start[0]} ${start[1]} Q ${control[0]} ${control[1]} ${end[0]} ${end[1]}`}
            pathLength={1}
            className="stroke-accent/35 intro-draw fill-none"
            style={introAt(INTRO.connectors + index * INTRO.connectorStep)}
            strokeWidth={1.25}
          />
        );
      })}

      {/* orchestration core */}
      <g className="intro-pop" style={introAt(INTRO.core)}>
        <ellipse
          rx="66"
          ry="18"
          className="stroke-text-subtle/50 fill-none"
          transform="rotate(-18)"
        />
        <ellipse
          rx="66"
          ry="18"
          className="stroke-text-subtle/40 fill-none"
          transform="rotate(24)"
        />
        <circle
          r={CORE_RADIUS * 100}
          className="stroke-text-subtle/50 fill-none"
          strokeDasharray="3 6"
        />
        <circle r="30" className="fill-surface stroke-accent/70" strokeWidth={1.25} />
        <circle r="12" className="fill-accent/80" />
      </g>

      {/* project nodes */}
      {nodes.map((node, index) => {
        const [x, y] = svgPoint(node.position);
        const radius = NODE_RADIUS * node.scale * 100;
        const glyph = (radius * 1.7) / 100;
        return (
          <g key={node.slug} transform={`translate(${x} ${y})`}>
            {/* An inner group, so the intro scales the node about its own centre. */}
            <g className="intro-pop" style={introAt(INTRO.nodes + index * INTRO.nodeStep)}>
              <circle r={radius} className="fill-bg stroke-border" />
              <g transform={`scale(${glyph}) translate(-50 -50)`}>
                <GlyphShapes kind={node.kind} />
              </g>
            </g>
          </g>
        );
      })}
    </svg>
  );
}
