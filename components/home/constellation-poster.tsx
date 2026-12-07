import Link from "next/link";
import type { ProjectSummary } from "@/lib/content/types";
import { GlyphShapes, glyphFor } from "@/components/projects/project-glyph";

/**
 * Static "Systems Constellation" poster (design spec §6, §11): the hero stays
 * visually complete without WebGL, and Phase 7's 3D scene will use it as its
 * fallback. The drawing is decorative; the HTML list below it carries the
 * project links (spec §7: every node has an HTML control).
 *
 * Slots follow the spec's point-down pentagon (world units, y up), scaled ×100
 * and flipped for SVG: the featured/first project sits at the base.
 */
const SLOTS: [number, number][] = [
  [0, -1.5],
  [-1.41, 1.21],
  [1.41, 1.21],
  [2.28, -0.46],
  [-2.28, -0.46],
];

const SHORT_LABELS: Record<string, string> = {
  "agent-compute-fabric": "ACF",
  "pdf-rag": "PDF RAG",
};

function toSvg([x, y]: [number, number]): [number, number] {
  return [x * 100, -y * 100];
}

export function ConstellationPoster({ projects }: { projects: ProjectSummary[] }) {
  const nodes = projects.slice(0, SLOTS.length).map((project, index) => {
    const [x, y] = toSvg(SLOTS[index]!);
    return { project, x, y };
  });

  return (
    <div>
      <svg
        viewBox="-320 -215 640 430"
        aria-hidden="true"
        focusable="false"
        className="mx-auto h-auto w-full max-w-[620px]"
      >
        <defs>
          <radialGradient id="constellation-haze">
            <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.16" />
            <stop offset="40%" stopColor="var(--color-secondary)" stopOpacity="0.05" />
            <stop offset="68%" stopColor="var(--color-bg)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="0" cy="0" r="300" fill="url(#constellation-haze)" />

        {/* connectors: gentle arcs from the core to each node */}
        {nodes.map(({ project, x, y }) => {
          const cx = x / 2 - y * 0.18;
          const cy = y / 2 + x * 0.18;
          return (
            <path
              key={`link-${project.slug}`}
              d={`M0 0 Q ${cx} ${cy} ${x} ${y}`}
              className="stroke-accent/35 fill-none"
              strokeWidth={1.25}
            />
          );
        })}

        {/* orchestration core */}
        <g>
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
          <circle r="44" className="stroke-text-subtle/50 fill-none" strokeDasharray="3 6" />
          <circle r="30" className="fill-surface stroke-accent/70" strokeWidth={1.25} />
          <circle r="12" className="fill-accent/80" />
        </g>

        {/* project nodes */}
        {nodes.map(({ project, x, y }) => (
          <g key={project.slug} transform={`translate(${x} ${y})`}>
            <circle r="44" className="fill-bg stroke-border" />
            <g transform="translate(-37.5 -37.5) scale(0.75)">
              <GlyphShapes kind={glyphFor(project.slug, project.capabilityGroups)} />
            </g>
            <text
              y={y > 0 ? 64 : -54}
              textAnchor="middle"
              className="fill-text-muted font-mono text-[15px] tracking-[0.12em] uppercase"
            >
              {SHORT_LABELS[project.slug] ?? project.title}
            </text>
          </g>
        ))}
      </svg>

      {nodes.length > 0 ? (
        <nav aria-label="Systems in the constellation" className="mt-4">
          <ul className="flex flex-wrap justify-center gap-2">
            {nodes.map(({ project }) => (
              <li key={project.slug}>
                <Link
                  href={`/projects/${project.slug}`}
                  className="border-border text-text-muted hover:text-text hover:border-accent/50 inline-flex min-h-11 items-center rounded-[var(--radius-control)] border px-3 font-mono text-xs tracking-[0.08em] transition-colors duration-[var(--motion-quick)]"
                >
                  {project.title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </div>
  );
}
