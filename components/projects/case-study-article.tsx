import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight, ChevronDown, CircleCheck } from "lucide-react";
import type { Project, ProjectMedia, ProjectRef } from "@/lib/content/types";
import { ArchitectureDiagram } from "@/components/projects/architecture-diagram";
import { TocHighlighter } from "@/components/projects/toc-highlighter";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { ExternalLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { Figure } from "@/components/ui/figure";
import { Prose } from "@/components/ui/prose";
import { Eyebrow } from "@/components/ui/section-heading";
import { TagList } from "@/components/ui/tag";

type Section = { id: string; toc: string; title: string; body: ReactNode };

function MediaList({ media, sizes }: { media: ProjectMedia[]; sizes?: string }) {
  return (
    <div className="space-y-10">
      {media.map((item) => (
        <Figure key={item.id} image={item} caption={item.caption} sizes={sizes} />
      ))}
    </div>
  );
}

function buildSections(project: Project): Section[] {
  const diagrams = project.media.filter((item) => item.kind === "diagram");
  const screenshots = project.media.filter((item) => item.kind === "image");
  const links = [
    project.repoUrl && { href: project.repoUrl, label: "Source repository" },
    project.demoUrl && { href: project.demoUrl, label: "Live demo" },
    project.videoUrl && { href: project.videoUrl, label: "Video walkthrough" },
  ].filter((link): link is { href: string; label: string } => Boolean(link));

  const sections: (Section | false)[] = [
    project.summary !== "" && {
      id: "overview",
      toc: "Overview",
      title: "Overview",
      body: <Prose text={project.summary} />,
    },
    project.problem !== "" && {
      id: "problem",
      toc: "Problem",
      title: "Problem and context",
      body: <Prose text={project.problem} />,
    },
    project.goals !== "" && {
      id: "goals",
      toc: "Goals",
      title: "Goals and constraints",
      body: <Prose text={project.goals} />,
    },
    (project.architecture !== "" || diagrams.length > 0 || project.sceneConfig !== null) && {
      id: "architecture",
      toc: "Architecture",
      title: "Architecture",
      body: (
        <div className="space-y-10">
          {project.sceneConfig ? (
            <ArchitectureDiagram config={project.sceneConfig} title={project.title} />
          ) : null}
          {diagrams.length > 0 ? <MediaList media={diagrams} /> : null}
          <Prose text={project.architecture} />
        </div>
      ),
    },
    project.workflow !== "" && {
      id: "workflow",
      toc: "Agent design",
      title: "Agent and workflow design",
      body: <Prose text={project.workflow} />,
    },
    project.decisions !== "" && {
      id: "decisions",
      toc: "Decisions",
      title: "Key technical decisions",
      body: <Prose text={project.decisions} />,
    },
    screenshots.length > 0 && {
      id: "screenshots",
      toc: "Screenshots",
      title: "Screenshots",
      body: <MediaList media={screenshots} />,
    },
    project.evaluation !== "" && {
      id: "evaluation",
      toc: "Evaluation",
      title: "Evaluation and evidence",
      body: <Prose text={project.evaluation} />,
    },
    (project.limitations !== "" || project.lessons !== "") && {
      id: "limitations",
      toc: "Limitations",
      title: project.lessons !== "" ? "Limitations and lessons" : "Limitations",
      body: (
        <div className="space-y-8">
          <Prose text={project.limitations} />
          {project.lessons !== "" ? (
            <div>
              <h3 className="text-xl font-semibold">Lessons</h3>
              <Prose text={project.lessons} className="mt-4" />
            </div>
          ) : null}
        </div>
      ),
    },
    project.nextSteps !== "" && {
      id: "next-steps",
      toc: "Next steps",
      title: "Next steps",
      body: <Prose text={project.nextSteps} />,
    },
    links.length > 0 && {
      id: "links",
      toc: "Links",
      title: "Links",
      body: (
        <ul className="space-y-3">
          {links.map((link) => (
            <li key={link.href}>
              <ExternalLink href={link.href}>{link.label}</ExternalLink>
            </li>
          ))}
        </ul>
      ),
    },
  ];
  return sections.filter((section): section is Section => section !== false);
}

function TocLinks({ sections }: { sections: Section[] }) {
  return (
    <ol className="space-y-1 text-sm">
      {sections.map((section) => (
        <li key={section.id}>
          <a
            href={`#${section.id}`}
            data-toc-link={section.id}
            className="text-text-muted hover:text-text aria-[current=location]:text-accent aria-[current=location]:border-accent border-border flex min-h-9 items-center border-l-2 pl-3 transition-colors duration-[var(--motion-quick)]"
          >
            {section.toc}
          </a>
        </li>
      ))}
    </ol>
  );
}

/**
 * The case study as visitors see it. The public page and the admin preview both
 * render this, so a preview shows exactly what publishing will show.
 */
export function CaseStudyArticle({
  project,
  previous,
  next,
  universe = false,
}: {
  project: Project;
  previous?: ProjectRef;
  next?: ProjectRef;
  /** Link to this project's pipeline in the Systems Universe (switched on, and the project has one). */
  universe?: boolean;
}) {
  const sections = buildSections(project);

  return (
    <article>
      <header className="border-border border-b">
        <Container className="pt-8 pb-12 md:pb-16">
          <Breadcrumb items={[{ label: "Work", href: "/projects" }, { label: project.title }]} />
          <Eyebrow className="mt-8">{project.category}</Eyebrow>
          <h1 className="mt-4 text-[clamp(2.5rem,5vw,4.25rem)] font-semibold">{project.title}</h1>
          <p className="text-text-muted mt-6 max-w-[62ch] text-lg leading-relaxed text-pretty md:text-xl">
            {project.tagline}
          </p>
          <div className="text-text-subtle mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            {project.ownership ? <p>{project.ownership}</p> : null}
            {project.repoUrl ? <ExternalLink href={project.repoUrl}>GitHub</ExternalLink> : null}
            {project.demoUrl ? <ExternalLink href={project.demoUrl}>Demo</ExternalLink> : null}
            {project.videoUrl ? <ExternalLink href={project.videoUrl}>Video</ExternalLink> : null}
            {universe ? (
              <Link
                href={`/universe?project=${project.slug}`}
                prefetch={false}
                className="text-accent hover:text-focus inline-flex min-h-11 items-center gap-1.5 font-medium transition-colors duration-[var(--motion-quick)]"
              >
                Explore this architecture in 3D
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            ) : null}
          </div>
          <TagList tags={project.techStack} label="Technologies" className="mt-8" />
          {project.evidencePoint ? (
            <aside
              aria-label="Evidence"
              className="border-accent/30 bg-accent-soft mt-8 flex max-w-[68ch] gap-3 rounded-[var(--radius-control)] border p-4"
            >
              <CircleCheck aria-hidden="true" className="text-accent mt-0.5 size-5 shrink-0" />
              <p className="text-text text-[0.9375rem]">{project.evidencePoint}</p>
            </aside>
          ) : null}
        </Container>
      </header>

      {project.cover ? (
        <Container className="pt-12">
          <Figure
            image={project.cover}
            fit="cover"
            preload
            sizes="(min-width: 1240px) 1112px, 100vw"
          />
        </Container>
      ) : null}

      <Container className="grid gap-10 py-12 md:py-16 lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-16">
        <nav aria-label="On this page" className="hidden lg:block">
          <div className="sticky top-28">
            <p className="text-text-subtle mb-3 font-mono text-xs tracking-[0.14em] uppercase">
              On this page
            </p>
            <TocLinks sections={sections} />
          </div>
        </nav>

        <div className="min-w-0">
          <details className="group border-border bg-surface mb-10 rounded-[var(--radius-control)] border lg:hidden">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 text-sm font-medium [&::-webkit-details-marker]:hidden">
              On this page
              <ChevronDown
                aria-hidden="true"
                className="text-text-subtle size-4 transition-transform duration-[var(--motion-quick)] group-open:rotate-180"
              />
            </summary>
            <nav aria-label="On this page" className="px-4 pb-4">
              <TocLinks sections={sections} />
            </nav>
          </details>

          <div className="space-y-16">
            {sections.map((section) => (
              <section
                key={section.id}
                id={section.id}
                aria-labelledby={`${section.id}-heading`}
                className="scroll-mt-24"
              >
                <h2
                  id={`${section.id}-heading`}
                  className="mb-6 text-[clamp(1.6rem,2.4vw,2rem)] font-semibold"
                >
                  {section.title}
                </h2>
                {section.body}
              </section>
            ))}
          </div>

          {previous || next ? (
            <nav
              aria-label="More case studies"
              className="border-border mt-20 grid gap-4 border-t pt-10 sm:grid-cols-2"
            >
              {previous ? (
                <Link
                  href={`/projects/${previous.slug}`}
                  prefetch
                  className="border-border hover:bg-surface-raised group rounded-[var(--radius-card)] border p-5"
                >
                  <span className="text-text-subtle flex items-center gap-1.5 font-mono text-xs tracking-[0.14em] uppercase">
                    <ArrowLeft aria-hidden="true" className="size-3.5" /> Previous
                  </span>
                  <span className="text-text mt-2 block font-medium">{previous.title}</span>
                </Link>
              ) : (
                <span aria-hidden="true" />
              )}
              {next ? (
                <Link
                  href={`/projects/${next.slug}`}
                  prefetch
                  className="border-border hover:bg-surface-raised group rounded-[var(--radius-card)] border p-5 text-right"
                >
                  <span className="text-text-subtle flex items-center justify-end gap-1.5 font-mono text-xs tracking-[0.14em] uppercase">
                    Next <ArrowRight aria-hidden="true" className="size-3.5" />
                  </span>
                  <span className="text-text mt-2 block font-medium">{next.title}</span>
                </Link>
              ) : null}
            </nav>
          ) : null}
        </div>
      </Container>
      <TocHighlighter sectionIds={sections.map((section) => section.id)} />
    </article>
  );
}
