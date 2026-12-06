import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageShell } from "@/components/layout/page-shell";
import { getProject, projects } from "@/lib/content/projects";

export function generateStaticParams() {
  return projects.map((project) => ({ slug: project.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/projects/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const project = getProject(slug);
  return project ? { title: project.title, description: project.tagline } : {};
}

export default async function ProjectPage({ params }: PageProps<"/projects/[slug]">) {
  const { slug } = await params;
  const project = getProject(slug);
  if (!project) notFound();

  return (
    <PageShell eyebrow={project.category} title={project.title}>
      <p>{project.tagline}</p>
      <p className="text-text-subtle mt-6 text-sm">
        Full case study arrives in Phase 5 / Phase 10.
      </p>
      <a href={project.repoUrl} className="text-accent mt-6 inline-block">
        Source repository →
      </a>
    </PageShell>
  );
}
