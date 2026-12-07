import type { CapabilityGroup } from "@/lib/content/types";
import { cn } from "@/lib/utils/cn";

/**
 * Abstract project visuals (design spec §6 node descriptions), drawn in a
 * 100 × 100 box. They stand in for real screenshots and diagrams until the owner
 * uploads them, and are reused as the nodes of the constellation poster.
 * Purely decorative: always aria-hidden.
 */

export type GlyphKind = "lattice" | "rings" | "waves" | "hub" | "stack" | "node";

const GLYPH_BY_SLUG: Record<string, GlyphKind> = {
  "agent-compute-fabric": "lattice",
  emma: "rings",
  koyalai: "waves",
  iris: "hub",
  "pdf-rag": "stack",
};

const GLYPH_BY_CAPABILITY: Record<CapabilityGroup, GlyphKind> = {
  agents: "hub",
  voice: "rings",
  retrieval: "stack",
  backend: "lattice",
};

export function glyphFor(slug: string, capabilities: CapabilityGroup[]): GlyphKind {
  return GLYPH_BY_SLUG[slug] ?? (capabilities[0] ? GLYPH_BY_CAPABILITY[capabilities[0]] : "node");
}

const line = "fill-none stroke-text-subtle";
const accent = "fill-none stroke-accent";

/** The glyph's shapes, for use inside any <svg> (translate/scale the parent <g>). */
export function GlyphShapes({ kind }: { kind: GlyphKind }) {
  switch (kind) {
    case "lattice":
      // microVM cells inside a containment cage; two cells active
      return (
        <g strokeWidth={1.5}>
          <rect
            x={14}
            y={14}
            width={72}
            height={72}
            rx={6}
            className={line}
            strokeDasharray="4 3"
          />
          {[0, 1, 2].flatMap((row) =>
            [0, 1, 2].map((col) => {
              const active = (row === 1 && col === 1) || (row === 0 && col === 2);
              return (
                <rect
                  key={`${row}-${col}`}
                  x={24 + col * 18}
                  y={24 + row * 18}
                  width={14}
                  height={14}
                  rx={2.5}
                  className={active ? "fill-accent/25 stroke-accent" : line}
                />
              );
            }),
          )}
        </g>
      );
    case "rings":
      // concentric acoustic rings with a travelling pulse
      return (
        <g strokeWidth={1.5}>
          <circle cx={50} cy={50} r={38} className={line} opacity={0.5} />
          <circle cx={50} cy={50} r={28} className={line} />
          <circle cx={50} cy={50} r={18} className={accent} />
          <circle cx={50} cy={50} r={7} className="fill-accent/70" />
          <circle cx={69.8} cy={30.2} r={3.5} className="fill-secondary" />
        </g>
      );
    case "waves":
      // two interlocking signal bands
      return (
        <g strokeWidth={2} strokeLinecap="round">
          <path d="M10 50 C 22 26, 34 26, 46 50 S 70 74, 90 50" className={accent} />
          <path
            d="M10 50 C 22 74, 34 74, 46 50 S 70 26, 90 50"
            className="stroke-secondary fill-none"
          />
          <path d="M10 50 H 90" className={line} strokeWidth={1} strokeDasharray="2 4" />
        </g>
      );
    case "hub":
      // an agent hub connected to its tool servers
      return (
        <g strokeWidth={1.5}>
          {[0, 1, 2, 3, 4, 5].map((index) => {
            const angle = (index / 6) * Math.PI * 2 - Math.PI / 2;
            const x = 50 + Math.cos(angle) * 34;
            const y = 50 + Math.sin(angle) * 34;
            return (
              <g key={index}>
                <line x1={50} y1={50} x2={x} y2={y} className={line} />
                <circle
                  cx={x}
                  cy={y}
                  r={6}
                  className={index === 1 ? "fill-accent/30 stroke-accent" : `${line} fill-bg`}
                />
              </g>
            );
          })}
          <circle cx={50} cy={50} r={12} className="fill-surface-raised stroke-accent" />
        </g>
      );
    case "stack":
      // document planes with indexed points
      return (
        <g strokeWidth={1.5}>
          {[0, 1, 2].map((index) => (
            <path
              key={index}
              d={`M22 ${62 - index * 14} L50 ${50 - index * 14} L78 ${62 - index * 14} L50 ${74 - index * 14} Z`}
              className={index === 2 ? "fill-accent/15 stroke-accent" : `${line} fill-bg/60`}
            />
          ))}
          {[
            [44, 33],
            [52, 30],
            [58, 36],
          ].map(([cx, cy]) => (
            <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={2} className="fill-secondary" />
          ))}
        </g>
      );
    default:
      return (
        <g strokeWidth={1.5}>
          <circle cx={50} cy={50} r={26} className={line} />
          <circle cx={50} cy={50} r={9} className="fill-accent/60" />
        </g>
      );
  }
}

/** Standalone glyph on a quiet grid, used as a card visual. The caller sets its size or ratio. */
export function ProjectVisual({ kind, className }: { kind: GlyphKind; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "bg-bg-soft relative flex items-center justify-center overflow-hidden",
        "bg-[radial-gradient(circle_at_50%_45%,rgb(98_214_197/0.10),transparent_60%),linear-gradient(rgb(190_210_226/0.05)_1px,transparent_1px),linear-gradient(90deg,rgb(190_210_226/0.05)_1px,transparent_1px)] bg-[size:100%_100%,24px_24px,24px_24px]",
        className,
      )}
    >
      {/* Strokes stay 1.5 px at any card size. */}
      <svg
        viewBox="0 0 100 100"
        className="h-1/2 max-h-44 w-auto [&_*]:[vector-effect:non-scaling-stroke]"
        focusable="false"
      >
        <GlyphShapes kind={kind} />
      </svg>
    </div>
  );
}
