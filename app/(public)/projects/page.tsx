import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/layout/page-shell";
import { projects } from "@/lib/content/projects";

export const metadata: Metadata = {
  title: "Work",
  description: "Selected AI engineering projects and case studies.",
};

export default function ProjectsPage() {
  return (
    <PageShell eyebrow="Work" title="Selected engineering work">
      <ul className="grid gap-4">
        {projects.map((project) => (
          <li key={project.slug}>
            <Link href={`/projects/${project.slug}`} className="text-text hover:text-accent">
              {project.title}
            </Link>{" "}
            — {project.tagline}
          </li>
        ))}
      </ul>
    </PageShell>
  );
}
