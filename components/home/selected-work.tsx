import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ProjectSummary } from "@/lib/content/types";
import { numberWord } from "@/lib/utils/number-word";
import { ProjectCard } from "@/components/projects/project-card";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";

/** "Five systems. Different problems. One systems-oriented approach." for any count. */
export function workIntro(count: number): string {
  if (count === 1) return "One system, documented from problem to limitations.";
  return `${numberWord(count)} systems. Different problems. One systems-oriented approach.`;
}

/**
 * Selected engineering work (spec §8 A): the featured project as a full-width
 * card, then the rest in a two-column grid. On the home page the heading, the
 * featured card and each card in the grid reveal in reading order.
 */
export function SelectedWork({ projects }: { projects: ProjectSummary[] }) {
  const featured = projects.find((project) => project.featured) ?? projects[0];
  const rest = projects.filter((project) => project !== featured);

  return (
    <section id="work" aria-labelledby="work-heading" className="scroll-mt-24 py-20 md:py-28">
      <Container>
        <SectionHeading
          id="work-heading"
          reveal
          eyebrow="Work"
          title="Selected engineering work"
          intro={projects.length > 0 ? workIntro(projects.length) : undefined}
        />

        {featured ? (
          <>
            <div data-reveal className="mt-12">
              <ProjectCard project={featured} variant="featured" />
            </div>
            {rest.length > 0 ? (
              <ul className="mt-5 grid gap-5 md:grid-cols-2">
                {rest.map((project) => (
                  <li key={project.slug} data-reveal>
                    <ProjectCard project={project} />
                  </li>
                ))}
              </ul>
            ) : null}
            <p data-reveal className="mt-10">
              <Link
                href="/projects"
                className="text-accent hover:text-focus inline-flex min-h-11 items-center gap-2 text-sm font-medium"
              >
                Search and filter all work
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </p>
          </>
        ) : (
          <p className="text-text-muted border-border mt-12 rounded-[var(--radius-card)] border border-dashed p-8">
            Case studies are being written up. In the meantime, the code is on GitHub.
          </p>
        )}
      </Container>
    </section>
  );
}
