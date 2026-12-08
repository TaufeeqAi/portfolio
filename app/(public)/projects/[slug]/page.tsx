import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getProject, getPublishedProjects, getSiteSettings } from "@/lib/content/queries";
import { caseStudyJsonLd, pageMetadata } from "@/lib/seo";
import { JsonLd } from "@/components/content/json-ld";
import { CaseStudyArticle } from "@/components/projects/case-study-article";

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
 * Published slugs are prerendered (generateStaticParams), and the slug is
 * awaited here, at the top, so each one's HTML is the whole case study: nothing
 * waits behind a placeholder for a script to reveal it. It reads the same
 * with JavaScript off, and the first paint already holds the article.
 */
export default async function CaseStudyPage({ params }: PageProps<"/projects/[slug]">) {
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
    <>
      <JsonLd
        data={caseStudyJsonLd({
          slug: project.slug,
          title: project.title,
          description: project.tagline || project.summary,
          keywords: project.tags,
        })}
      />
      <CaseStudyArticle
        project={project}
        previous={previous}
        next={next}
        universe={settings.sections.universe && project.sceneConfig !== null}
      />
    </>
  );
}
