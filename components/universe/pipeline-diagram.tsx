import {
  layoutPipeline,
  SIDE_LABEL_OFFSET,
  STAGE_RADIUS,
  type LaidOutStage,
  type Orientation,
  type PipelineLayout,
} from "@/lib/universe/layout";
import { wrapLabel } from "@/lib/universe/labels";
import type { SceneConfig, StageKind } from "@/lib/universe/types";
import { cn } from "@/lib/utils/cn";

/**
 * The static pipeline diagram (plan §7b.8, static tier): the same procedural
 * layout as the 3D pipeline (lib/universe/layout.ts), drawn in SVG units of
 * world × 100 with y flipped. Shown without JavaScript or WebGL, with
 * Save-Data, after a lost context, and when the visitor turns 3D off.
 *
 * Both orientations are rendered; CSS shows the one that suits the screen.
 * Stage kinds differ by shape and the alert branch by its dashes, so neither
 * relies on colour alone (plan §7b.7). The side panel carries the same stages
 * as text, so the drawing itself is summarised in one label.
 */

const UNIT = 100;
const R = STAGE_RADIUS * UNIT;

/**
 * Label type size (SVG units) and how many lines a name may wrap onto. The
 * portrait drawing is for phones, where it shows above the panel's numbered
 * stage list at a small scale: there the numbers stand in for the names, large
 * enough to read.
 */
const LABEL_TYPE: Record<Orientation, { size: number; lines: number }> = {
  landscape: { size: 14, lines: 3 },
  portrait: { size: 24, lines: 0 },
};
const LINE_HEIGHT = 1.25;
/** Monospace glyphs are about 0.6 em wide. */
const GLYPH = 0.62;
/** Space kept between neighbouring labels, and the most room any label gets. */
const LABEL_GAP = 14;
const MAX_ROOM = 260;
/** Labels nearer than this vertically share a row. */
const LABEL_BAND = 60;
const LABEL_OFFSET = R + 26;
/** A label beside its module starts this far from its centre, as in 3D. */
const SIDE_OFFSET = SIDE_LABEL_OFFSET * UNIT;

const beside = (stage: LaidOutStage) => stage.labelSide === "right" || stage.labelSide === "left";

/**
 * Each stage's label as lines. A label above or below its module is as wide as
 * the gap to its nearest such neighbour in the same row allows; a label beside
 * its module takes the room the layout gave it. Where even that is too tight,
 * only the number shows. The side panel always lists the full names.
 */
function stageLabels(layout: PipelineLayout): Map<string, string[]> {
  const type = LABEL_TYPE[layout.orientation];
  const labelY = (stage: LaidOutStage) =>
    -stage.position.y * UNIT + (stage.labelSide === "above" ? -LABEL_OFFSET : LABEL_OFFSET);
  const labels = new Map<string, string[]>();
  for (const stage of layout.stages) {
    let width = stage.labelRoom * UNIT;
    if (!beside(stage)) {
      let room = MAX_ROOM;
      for (const other of layout.stages) {
        if (other === stage || beside(other)) continue;
        if (Math.abs(labelY(stage) - labelY(other)) < LABEL_BAND) {
          room = Math.min(room, Math.abs(stage.position.x - other.position.x) * UNIT);
        }
      }
      width = room - LABEL_GAP;
    }
    const perLine = Math.floor(width / (GLYPH * type.size));
    const number = String(stage.number).padStart(2, "0");
    labels.set(
      stage.id,
      type.lines === 0 || perLine < 7
        ? [number]
        : wrapLabel(`${number} ${stage.label}`, perLine, type.lines),
    );
  }
  return labels;
}

/** Everything drawn (shapes, focus rings, labels, curves), plus a little air. */
function viewBox(layout: PipelineLayout, labels: Map<string, string[]>) {
  const type = LABEL_TYPE[layout.orientation];
  const lineHeight = type.size * LINE_HEIGHT;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const add = (x: number, y: number) => {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  };
  for (const stage of layout.stages) {
    const x = stage.position.x * UNIT;
    const y = -stage.position.y * UNIT;
    add(x - R * 1.5, y - R * 1.5);
    add(x + R * 1.5, y + R * 1.5);
    const lines = labels.get(stage.id) ?? [];
    const width = Math.max(0, ...lines.map((line) => line.length)) * GLYPH * type.size;
    const height = lines.length * lineHeight;
    if (stage.labelSide === "right") {
      add(x + SIDE_OFFSET, y - height / 2);
      add(x + SIDE_OFFSET + width, y + height / 2);
    } else if (stage.labelSide === "left") {
      add(x - SIDE_OFFSET - width, y - height / 2);
      add(x - SIDE_OFFSET, y + height / 2);
    } else {
      const top = stage.labelSide === "above" ? y - LABEL_OFFSET - height : y + LABEL_OFFSET;
      add(x - width / 2, top);
      add(x + width / 2, top + height);
    }
  }
  // A Bézier curve stays inside the hull of its control points.
  for (const edge of layout.edges) for (const p of edge.points) add(p.x * UNIT, -p.y * UNIT);
  const pad = 18;
  return [minX - pad, minY - pad, maxX - minX + 2 * pad, maxY - minY + 2 * pad]
    .map((value) => value.toFixed(1))
    .join(" ");
}

const point = (p: { x: number; y: number }) =>
  `${(p.x * UNIT).toFixed(1)} ${(-p.y * UNIT).toFixed(1)}`;

function polygon(sides: number, radius: number, rotation = 0) {
  return Array.from({ length: sides }, (_, index) => {
    const angle = rotation + (index / sides) * Math.PI * 2;
    return `${(Math.cos(angle) * radius).toFixed(1)},${(Math.sin(angle) * radius).toFixed(1)}`;
  }).join(" ");
}

/** One outline per stage kind, echoing the 3D modules' silhouettes. */
function StageShape({ kind }: { kind: StageKind }) {
  switch (kind) {
    case "input":
      return (
        <>
          <circle r={R * 0.85} />
          <circle r={R * 0.45} />
        </>
      );
    case "process":
      return <rect x={-R * 0.7} y={-R * 0.7} width={R * 1.4} height={R * 1.4} rx={4} />;
    case "model":
      return <polygon points={polygon(6, R * 0.9, Math.PI / 6)} />;
    case "store":
      return (
        <>
          <ellipse cy={-R * 0.42} rx={R * 0.85} ry={R * 0.28} />
          <ellipse rx={R * 0.85} ry={R * 0.28} />
          <ellipse cy={R * 0.42} rx={R * 0.85} ry={R * 0.28} />
        </>
      );
    case "gate":
      return <polygon points={polygon(4, R, -Math.PI / 2)} />;
    case "output":
      return <polygon points={polygon(5, R * 0.9, -Math.PI / 2)} />;
    default:
      return <circle r={R * 0.6} />;
  }
}

function Diagram({
  layout,
  alertTargets,
  focused,
  size = "size-full",
  className,
}: {
  layout: PipelineLayout;
  alertTargets: Set<number>;
  focused: string | null;
  /** How the drawing is sized: by default it fills its container. */
  size?: string;
  className?: string;
}) {
  const labels = stageLabels(layout);
  return (
    <svg
      viewBox={viewBox(layout, labels)}
      aria-hidden="true"
      focusable="false"
      className={cn(size, className)}
    >
      {layout.edges.map((edge) => {
        const [a, b, c, d] = edge.points;
        const alert = edge.variant === "alert";
        return (
          <path
            key={`${edge.from}-${edge.to}`}
            d={`M${point(a)} C ${point(b)} ${point(c)} ${point(d)}`}
            className={cn(
              "fill-none",
              alert
                ? "stroke-alert"
                : edge.variant === "branch"
                  ? "stroke-secondary/70"
                  : "stroke-accent/60",
            )}
            strokeWidth={alert ? 2.5 : 2}
            strokeDasharray={alert ? "9 7" : undefined}
            strokeLinecap="round"
          />
        );
      })}
      {layout.stages.map((stage) => (
        <StageMark
          key={stage.id}
          stage={stage}
          alert={alertTargets.has(stage.index)}
          focused={stage.id === focused}
          lines={labels.get(stage.id) ?? []}
          orientation={layout.orientation}
        />
      ))}
    </svg>
  );
}

function StageMark({
  stage,
  alert,
  focused,
  lines,
  orientation,
}: {
  stage: LaidOutStage;
  alert: boolean;
  focused: boolean;
  lines: string[];
  orientation: Orientation;
}) {
  const side = stage.labelSide;
  const type = LABEL_TYPE[orientation];
  const lineHeight = type.size * LINE_HEIGHT;
  const x = stage.position.x * UNIT;
  const y = -stage.position.y * UNIT;
  const spread = (lines.length - 1) * lineHeight;
  // Above: the last line sits on the offset. Below: the first hangs from it.
  // Beside: the lines centre on the module.
  const text: {
    x: number;
    y: number;
    baseline: "auto" | "hanging" | "central";
    anchor: "start" | "middle" | "end";
  } =
    side === "above"
      ? { x: 0, y: -LABEL_OFFSET - spread, baseline: "auto", anchor: "middle" }
      : side === "below"
        ? { x: 0, y: LABEL_OFFSET, baseline: "hanging", anchor: "middle" }
        : {
            x: side === "right" ? SIDE_OFFSET : -SIDE_OFFSET,
            y: -spread / 2,
            baseline: "central",
            anchor: side === "right" ? "start" : "end",
          };
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
      {focused ? <circle r={R * 1.45} className="stroke-text fill-none" strokeWidth={1.5} /> : null}
      <g
        className={cn(
          "fill-surface",
          alert ? "stroke-alert" : "stroke-accent",
          focused ? "[stroke-width:2.5]" : "[stroke-width:1.75]",
        )}
      >
        <StageShape kind={stage.kind} />
      </g>
      <text
        y={text.y}
        dominantBaseline={text.baseline}
        textAnchor={text.anchor}
        fontSize={type.size}
        // A halo in the background colour keeps text readable where a path passes behind it.
        className={cn(
          "stroke-bg [stroke-width:5px] font-mono [paint-order:stroke] [stroke-linejoin:round]",
          focused ? "fill-text" : "fill-text-muted",
        )}
      >
        {lines.map((line, index) => (
          <tspan key={index} x={text.x} dy={index === 0 ? 0 : lineHeight}>
            {index === 0 ? (
              <>
                <tspan className="fill-text-subtle">{line.slice(0, 2)}</tspan>
                {line.slice(2)}
              </>
            ) : (
              line
            )}
          </tspan>
        ))}
      </text>
    </g>
  );
}

export function PipelineDiagram({
  config,
  title,
  focused = null,
  portraitSize,
  className,
}: {
  config: SceneConfig;
  title: string;
  focused?: string | null;
  /**
   * Sizing for the portrait drawing, in place of filling the container: e.g.
   * "h-auto w-full max-h-[30rem]" keeps its own proportions up to a height.
   */
  portraitSize?: string;
  className?: string;
}) {
  const landscape = layoutPipeline(config, "landscape");
  const portrait = layoutPipeline(config, "portrait");
  const alertTargets = new Set(
    landscape.edges.filter((edge) => edge.variant === "alert").map((edge) => edge.to),
  );
  const first = config.stages[0]?.label ?? "";
  const last = config.stages.at(-1)?.label ?? "";
  const branches = config.edges.filter((edge) => edge.variant === "alert").length;
  const summary =
    `Diagram of ${title}’s pipeline: ${config.stages.length} stages from ${first} to ${last}` +
    (branches > 0
      ? `, with ${branches === 1 ? "an alert branch" : `${branches} alert branches`}.`
      : ".");
  return (
    <figure role="img" aria-label={summary} className={cn("relative m-0", className)}>
      <Diagram
        layout={landscape}
        alertTargets={alertTargets}
        focused={focused}
        className="portrait:hidden"
      />
      <Diagram
        layout={portrait}
        alertTargets={alertTargets}
        focused={focused}
        size={portraitSize}
        className="hidden portrait:block"
      />
    </figure>
  );
}
