import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, CircleCheck } from "lucide-react";
import type { ProjectSummary } from "@/lib/content/types";
import { cn } from "@/lib/utils/cn";
import { TagList } from "@/components/ui/tag";
import { ProjectVisual, glyphFor } from "./project-glyph";

/**
 * Project card (IA §4.1). The title link is stretched over the whole card, so the
 * card is one large target for pointer and touch, while keyboard and screen-reader
 * users meet one "case study" link plus the separate repository link.
 *
 * Hover and keyboard focus get the same response (spec §15): a raised surface,
 * an accent edge, and, when motion is allowed, a 2 px lift with the visual
 * easing slightly closer. With reduced motion only the colours change.
 */

/** The card's visual grows a little while the card is hovered or focused. */
const visualMotion =
  "transition-[scale] duration-[var(--motion-reveal)] ease-[var(--ease-standard)] motion-safe:group-hover/card:scale-[1.03] motion-safe:group-focus-within/card:scale-[1.03]";
export function ProjectCard({
  project,
  variant = "default",
  headingLevel = 3,
}: {
  project: ProjectSummary;
  variant?: "default" | "featured";
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const featured = variant === "featured";
  const tags = project.tags.length > 0 ? project.tags : project.techStack.slice(0, 5);

  return (
    <article
      className={cn(
        "group/card border-border bg-surface relative flex h-full flex-col overflow-hidden rounded-[var(--radius-card)] border",
        "hover:bg-surface-raised focus-within:bg-surface-raised hover:border-accent/30 focus-within:border-accent/30",
        "focus-within:shadow-[0_24px_48px_-28px_rgb(0_0_0/0.9)] hover:shadow-[0_24px_48px_-28px_rgb(0_0_0/0.9)]",
        "motion-safe:focus-within:-translate-y-0.5 motion-safe:hover:-translate-y-0.5",
        "transition-[background-color,border-color,box-shadow,translate] duration-[var(--motion-standard)] ease-[var(--ease-standard)]",
        featured && "lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]",
      )}
    >
      <div
        className={cn(
          "border-border overflow-hidden border-b",
          featured && "lg:border-r lg:border-b-0",
        )}
      >
        {project.cover ? (
          <div
            className={cn(
              "relative aspect-[16/10]",
              featured && "lg:aspect-auto lg:h-full lg:min-h-80",
            )}
          >
            <Image
              src={project.cover.src}
              alt={project.cover.alt}
              fill
              sizes={
                featured ? "(min-width: 1024px) 620px, 100vw" : "(min-width: 768px) 560px, 100vw"
              }
              className={cn("object-cover", visualMotion)}
            />
          </div>
        ) : (
          <ProjectVisual
            kind={glyphFor(project.slug, project.capabilityGroups)}
            className={cn("aspect-[2/1]", featured && "lg:aspect-auto lg:h-full lg:min-h-80")}
            glyphClassName={visualMotion}
          />
        )}
      </div>

      <div className={cn("flex flex-1 flex-col p-6 sm:p-7", featured && "lg:p-10")}>
        <p className="text-text-subtle font-mono text-xs tracking-[0.14em] uppercase">
          {project.category}
          {featured ? <span className="text-accent"> · Featured</span> : null}
        </p>
        <Heading
          className={cn(
            "mt-3 font-semibold",
            featured ? "text-[clamp(1.6rem,2.6vw,2.25rem)]" : "text-[1.45rem]",
          )}
        >
          {/* prefetch: the cards are the main way into a case study, so load the
              whole (static) page ahead of the click instead of the skeleton. */}
          <Link
            href={`/projects/${project.slug}`}
            prefetch
            className="focus-visible:after:outline-focus after:absolute after:inset-0 after:rounded-[var(--radius-card)] after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-[-3px]"
          >
            {project.title}
          </Link>
        </Heading>
        <p className={cn("text-text-muted mt-3", featured && "text-lg")}>{project.tagline}</p>

        <TagList tags={tags} label={`${project.title} technologies`} className="mt-5" />

        {project.evidencePoint ? (
          <p className="text-text-muted mt-5 flex gap-2.5 text-sm">
            <CircleCheck aria-hidden="true" className="text-accent mt-0.5 size-4 shrink-0" />
            <span>{project.evidencePoint}</span>
          </p>
        ) : null}

        <div className="mt-auto flex flex-wrap items-center gap-x-6 gap-y-3 pt-6 text-sm">
          <span
            aria-hidden="true"
            className="text-accent inline-flex items-center gap-1.5 font-medium"
          >
            View case study
            <ArrowRight className="size-4 transition-[translate] duration-[var(--motion-quick)] motion-safe:group-focus-within/card:translate-x-0.5 motion-safe:group-hover/card:translate-x-0.5" />
          </span>
          {project.repoUrl ? (
            <a
              href={project.repoUrl}
              rel="noreferrer"
              className="text-text-muted hover:text-text relative z-10 inline-flex min-h-11 items-center gap-1"
            >
              GitHub
              <span className="sr-only"> repository for {project.title}</span>
              <ArrowUpRight aria-hidden="true" className="size-3.5" />
            </a>
          ) : null}
        </div>
      </div>
    </article>
  );
}
