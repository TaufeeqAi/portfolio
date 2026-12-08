import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import type { MouseEvent, RefObject } from "react";
import {
  ILLUSTRATIVE_CAPTION,
  PUBLISHABLE_CLAIMS,
  STAGE_KIND_LABELS,
  type SceneConfig,
} from "@/lib/universe/types";
import { cn } from "@/lib/utils/cn";
import { numberWord } from "@/lib/utils/number-word";

/**
 * The side panel (plan §7b.7): the primary interface to the universe, for
 * everyone, not a fallback. A list of systems, and inside an unfolded system
 * an ordered list of its stages as buttons, with the focused stage explained
 * above it and the case study always one link away.
 *
 * Every control is a submit button in a GET form, so the whole panel works
 * without JavaScript: the server renders whatever `?project=&stage=` asks for.
 * With JavaScript the page handles the click itself and keeps the URL in step.
 */

export type UniverseEntry = {
  slug: string;
  title: string;
  category: string;
  tagline: string;
  href: string;
  config: SceneConfig | null;
};

type Handlers = {
  /** Called on a plain click; return true to keep the browser from submitting the form. */
  onOpen: (slug: string) => boolean;
  onClose: () => boolean;
  onStage: (id: string) => boolean;
  onPreview: (slug: string | null) => void;
  onPreviewStage: (id: string | null) => void;
};

/** A plain primary click, not one meant to open a new tab or window. */
function plainClick(event: MouseEvent) {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

const intercept = (handle: () => boolean) => (event: MouseEvent) => {
  if (plainClick(event) && handle()) event.preventDefault();
};

export function OverviewPanel({
  projects,
  preview,
  basePath,
  onOpen,
  onPreview,
}: {
  projects: UniverseEntry[];
  preview: string | null;
  basePath: string;
} & Pick<Handlers, "onOpen" | "onPreview">) {
  const unfoldable = projects.filter((project) => project.config).length;
  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
      <h2 className="text-text font-display text-2xl font-semibold">Explore the systems</h2>
      <p className="text-text-muted mt-2 text-sm leading-relaxed">
        Each system is drawn from its documented architecture.{" "}
        {unfoldable > 0
          ? "Choose one to unfold its pipeline and step through it, stage by stage."
          : "Their pipelines will appear here as they are documented."}
      </p>
      {projects.length === 0 ? (
        <p className="text-text-muted mt-5 text-sm">No systems are published yet.</p>
      ) : (
        <form action={basePath} method="get" className="mt-5">
          <ul className="space-y-2">
            {projects.map((project) => {
              const active = project.slug === preview;
              const events = {
                onPointerEnter: () => onPreview(project.slug),
                onPointerLeave: () => onPreview(null),
                onFocus: () => onPreview(project.slug),
                onBlur: () => onPreview(null),
              };
              if (!project.config) {
                return (
                  <li key={project.slug}>
                    <div
                      {...events}
                      data-active={active}
                      className="border-border data-[active=true]:border-accent/40 rounded-[var(--radius-control)] border px-4 py-3"
                    >
                      <span className="text-text-subtle block font-mono text-[0.6875rem] tracking-[0.12em] uppercase">
                        {project.category}
                      </span>
                      <span className="text-text font-display mt-0.5 block text-lg font-semibold">
                        {project.title}
                      </span>
                      <span className="text-text-subtle mt-1 block text-xs">
                        Its architecture isn’t in the universe yet.
                      </span>
                      <Link
                        href={project.href}
                        className="text-accent hover:text-focus mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium"
                      >
                        Read the case study<span className="sr-only"> for {project.title}</span>
                        <ArrowRight aria-hidden="true" className="size-4" />
                      </Link>
                    </div>
                  </li>
                );
              }
              const stages = project.config.stages.length;
              return (
                <li key={project.slug}>
                  <button
                    type="submit"
                    name="project"
                    value={project.slug}
                    data-project-button={project.slug}
                    data-active={active}
                    onClick={intercept(() => onOpen(project.slug))}
                    {...events}
                    className="border-border hover:border-accent/50 data-[active=true]:border-accent/60 data-[active=true]:bg-accent-soft group w-full rounded-[var(--radius-control)] border px-4 py-3 text-left transition-colors duration-[var(--motion-quick)]"
                  >
                    <span className="text-text-subtle block font-mono text-[0.6875rem] tracking-[0.12em] uppercase">
                      {project.category}
                    </span>
                    <span className="text-text font-display mt-0.5 block text-lg font-semibold">
                      {project.title}
                    </span>
                    <span className="text-accent mt-1 flex items-center gap-1.5 text-sm">
                      Unfold the architecture
                      <span className="text-text-subtle">· {stages} stages</span>
                      <ArrowRight
                        aria-hidden="true"
                        className="ml-auto size-4 transition-transform group-hover:translate-x-0.5"
                      />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </form>
      )}
    </div>
  );
}

export function ProjectPanel({
  project,
  stage,
  hoverStage,
  heading,
  basePath,
  onClose,
  onStage,
  onPreviewStage,
}: {
  project: UniverseEntry & { config: SceneConfig };
  stage: string | null;
  hoverStage: string | null;
  heading: RefObject<HTMLHeadingElement | null>;
  basePath: string;
} & Pick<Handlers, "onClose" | "onStage" | "onPreviewStage">) {
  const { config } = project;
  const total = config.stages.length;
  const alertTargets = new Set(
    config.edges.filter((edge) => edge.variant === "alert").map((edge) => edge.to),
  );
  const index = stage ? config.stages.findIndex((item) => item.id === stage) : -1;
  const focused = index >= 0 ? config.stages[index]! : null;
  const claim = focused?.metric ? PUBLISHABLE_CLAIMS[focused.metric.claimId] : undefined;

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
        <a
          href={basePath}
          onClick={intercept(onClose)}
          className="text-text-muted hover:text-text -ml-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-sm transition-colors duration-[var(--motion-quick)]"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          All systems
        </a>
        <p className="text-text-subtle mt-2 font-mono text-[0.6875rem] tracking-[0.12em] uppercase">
          {project.category}
        </p>
        <h2
          ref={heading}
          tabIndex={-1}
          className="text-text font-display mt-1 text-2xl font-semibold outline-none"
        >
          {project.title}
        </h2>
        {project.tagline ? (
          <p className="text-text-muted mt-2 text-sm leading-relaxed">{project.tagline}</p>
        ) : null}
        <p className="border-border text-text-subtle mt-4 border-l-2 pl-3 text-xs leading-relaxed">
          {ILLUSTRATIVE_CAPTION}
        </p>

        <section
          aria-label="Selected stage"
          className="border-border bg-surface-raised/60 mt-5 rounded-[var(--radius-card)] border p-4"
        >
          {focused ? (
            <>
              <p className="text-text-subtle font-mono text-[0.6875rem] tracking-[0.12em] uppercase">
                Stage {index + 1} of {total} · {STAGE_KIND_LABELS[focused.kind]}
                {alertTargets.has(focused.id) ? " · Alert path" : ""}
              </p>
              <h3 className="text-text font-display mt-1.5 text-lg font-semibold">
                {focused.label}
              </h3>
              <p className="text-text-muted mt-2 text-sm leading-relaxed">{focused.description}</p>
              {focused.metric && claim ? (
                <p className="text-text mt-3 text-sm">
                  <span className="text-text-subtle">{focused.metric.label}:</span>{" "}
                  {focused.metric.value}
                  <span className="text-text-subtle mt-1 block text-xs">
                    Measured under: {claim.conditions}
                  </span>
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-text-muted text-sm leading-relaxed">
              Choose a stage to see what it does.
              {alertTargets.size > 0
                ? " The dashed path is the alert branch, which leaves the main flow."
                : ""}
            </p>
          )}
        </section>

        <h3 className="text-text-subtle mt-6 font-mono text-[0.6875rem] tracking-[0.12em] uppercase">
          Pipeline · {numberWord(total)} stages
        </h3>
        <form action={basePath} method="get" className="mt-2">
          <input type="hidden" name="project" value={project.slug} />
          <ol className="space-y-1">
            {config.stages.map((item, position) => {
              const current = item.id === stage;
              return (
                <li key={item.id}>
                  <button
                    type="submit"
                    name="stage"
                    value={item.id}
                    aria-current={current ? "step" : undefined}
                    data-hovered={item.id === hoverStage}
                    onClick={intercept(() => onStage(item.id))}
                    onPointerEnter={() => onPreviewStage(item.id)}
                    onPointerLeave={() => onPreviewStage(null)}
                    onFocus={() => onPreviewStage(item.id)}
                    onBlur={() => onPreviewStage(null)}
                    className={cn(
                      "text-text-muted hover:bg-surface-raised hover:text-text data-[hovered=true]:text-text flex min-h-11 w-full items-center gap-3 rounded-[var(--radius-control)] border border-transparent px-3 py-2 text-left text-sm transition-colors duration-[var(--motion-quick)]",
                      "aria-[current=step]:border-accent/50 aria-[current=step]:bg-accent-soft aria-[current=step]:text-text",
                    )}
                  >
                    <span className="text-text-subtle w-6 shrink-0 font-mono text-xs">
                      {String(position + 1).padStart(2, "0")}
                    </span>
                    <span className="min-w-0 flex-1">{item.label}</span>
                    <span className="text-text-subtle shrink-0 font-mono text-[0.625rem] tracking-[0.1em] uppercase">
                      {alertTargets.has(item.id) ? "Alert" : STAGE_KIND_LABELS[item.kind]}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </form>
      </div>
      <div className="border-border border-t px-5 py-2">
        <Link
          href={project.href}
          className="text-accent hover:text-focus inline-flex min-h-11 items-center gap-1.5 text-sm font-medium transition-colors duration-[var(--motion-quick)]"
        >
          Read the full case study<span className="sr-only"> for {project.title}</span>
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
    </>
  );
}
