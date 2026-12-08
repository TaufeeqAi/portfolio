import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getProject, getPublishedProjects, getSiteSettings } from "@/lib/content/queries";
import { pageMetadata } from "@/lib/seo";
import { CaseStudyArticle } from "@/components/projects/case-study-article";
import { CaseStudySkeleton } from "@/components/projects/case-study-skeleton";

/** Returned when nothing is published yet: Cache Components needs at least one param. */
const PLACEHOLDER_SLUG = "__placeholder__";

export async function generateStaticParams() {
  const projects = await getPublishedProjects();
  if (projects.length === 0) return [{ slug: PLACEHOLDER_SLUG }];
  return projects.map((project) => ({ slug: project.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/projects/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const project = await getProject(slug);
  if (!project) return { title: "Not found" };
  return pageMetadata({
    title: project.title,
    description: project.tagline || project.summary,
    path: `/projects/${project.slug}`,
    image: "colocated",
    type: "article",
  });
}

/**
 * The slug is URL data. Awaiting it here would tie the route's App Shell — the
 * instant UI every case-study link shares — to a single URL, so only the part
 * that needs it waits, behind the skeleton. Published slugs are prerendered:
 * a direct visit still gets the whole case study as static HTML, and links
 * that prefetch (cards, previous/next) carry it before the click.
 */
export default function CaseStudyPage({ params }: PageProps<"/projects/[slug]">) {
  return (
    <Suspense fallback={<CaseStudySkeleton />}>
      <CaseStudy params={params} />
    </Suspense>
  );
}

async function CaseStudy({ params }: { params: PageProps<"/projects/[slug]">["params"] }) {
  const { slug } = await params;
  const [project, projects, settings] = await Promise.all([
    getProject(slug),
    getPublishedProjects(),
    getSiteSettings(),
  ]);
  if (!project) notFound();

  const index = projects.findIndex((item) => item.slug === project.slug);
  const previous = index > 0 ? projects[index - 1] : undefined;
  const next = index >= 0 && index < projects.length - 1 ? projects[index + 1] : undefined;

  return (
    <CaseStudyArticle
      project={project}
      previous={previous}
      next={next}
      universe={settings.sections.universe && project.sceneConfig !== null}
    />
  );
}
