import type { Metadata } from "next";
import { getPublishedProjects } from "@/lib/content/queries";
import { pageMetadata } from "@/lib/seo";
import { ProjectDirectory } from "@/components/projects/project-directory";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";

export const metadata: Metadata = pageMetadata({
  title: "Work",
  description:
    "Case studies of AI systems: agent infrastructure, voice AI, retrieval, and multi-agent tooling — how each is built, tested, and where it falls short.",
  path: "/projects",
});

export default async function ProjectsPage() {
  const projects = await getPublishedProjects();
  return (
    <Container className="py-16 md:py-24">
      <SectionHeading
        level={1}
        eyebrow="Work"
        title="Selected engineering work"
        intro="Each case study covers the problem, the architecture, how it was tested, and its limitations. Search by technology or filter by capability."
      />
      <div className="mt-12">
        <ProjectDirectory projects={projects} />
      </div>
    </Container>
  );
}
