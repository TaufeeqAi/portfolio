import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Download } from "lucide-react";
import {
  getEducation,
  getFocusGroups,
  getProfile,
  getPublishedProjects,
  getSocialLinks,
} from "@/lib/content/queries";
import { formatMonthRange } from "@/lib/dates";
import { pageMetadata } from "@/lib/seo";
import { ExternalLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";

export const metadata: Metadata = pageMetadata({
  title: "Résumé",
  description:
    "Résumé of Taufeeq Ahmad: education, selected AI engineering projects, and technical skills.",
  path: "/resume",
});

function ResumeSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-border grid gap-6 border-t py-10 md:grid-cols-[200px_minmax(0,1fr)]">
      <h2 className="text-text-subtle font-mono text-xs tracking-[0.14em] uppercase md:pt-1.5">
        {title}
      </h2>
      <div>{children}</div>
    </section>
  );
}

export default async function ResumePage() {
  const [profile, education, projects, focusGroups, links] = await Promise.all([
    getProfile(),
    getEducation(),
    getPublishedProjects(),
    getFocusGroups(),
    getSocialLinks(),
  ]);

  return (
    <Container className="py-16 md:py-24">
      <SectionHeading level={1} eyebrow="Résumé" title={profile.name} intro={profile.headline} />

      <div className="border-border bg-surface mt-10 flex flex-col gap-4 rounded-[var(--radius-card)] border p-6 sm:flex-row sm:items-center sm:justify-between">
        {profile.resumeUrl ? (
          <>
            <p className="text-text-muted">The full résumé as a PDF.</p>
            <a
              href={profile.resumeUrl}
              className="bg-accent text-bg hover:bg-focus inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-6 text-sm font-medium"
            >
              <Download aria-hidden="true" className="size-4" />
              Download résumé (PDF)
            </a>
          </>
        ) : (
          <p className="text-text-muted">
            The PDF résumé is being updated. The summary below is current.
          </p>
        )}
      </div>

      <div className="mt-12">
        {links.length > 0 ? (
          <ResumeSection title="Links">
            <ul className="flex flex-wrap gap-x-6 gap-y-2">
              {links.map((link) => (
                <li key={link.url}>
                  <ExternalLink href={link.url}>{link.label}</ExternalLink>
                </li>
              ))}
            </ul>
          </ResumeSection>
        ) : null}

        {education.length > 0 ? (
          <ResumeSection title="Education">
            <ul className="space-y-5">
              {education.map((entry) => (
                <li key={entry.id}>
                  <p className="text-text font-medium">
                    {entry.qualification}
                    {entry.field ? `, ${entry.field}` : ""}
                  </p>
                  <p className="text-text-muted text-sm">
                    {entry.institution}
                    {entry.location ? `, ${entry.location}` : ""}
                    {entry.startDate || entry.endDate
                      ? ` · ${formatMonthRange(entry.startDate, entry.endDate)}`
                      : ""}
                  </p>
                </li>
              ))}
            </ul>
          </ResumeSection>
        ) : null}

        {projects.length > 0 ? (
          <ResumeSection title="Projects">
            <ul className="space-y-6">
              {projects.map((project) => (
                <li key={project.slug}>
                  <p className="text-text font-medium">
                    <Link href={`/projects/${project.slug}`} className="hover:text-accent">
                      {project.title}
                    </Link>
                    <span className="text-text-subtle"> · {project.category}</span>
                  </p>
                  <p className="text-text-muted mt-1 max-w-[68ch] text-[0.9375rem]">
                    {project.tagline}
                  </p>
                  <p className="text-text-subtle mt-1 font-mono text-xs">
                    {project.techStack.join(" · ")}
                  </p>
                </li>
              ))}
            </ul>
          </ResumeSection>
        ) : null}

        {focusGroups.length > 0 ? (
          <ResumeSection title="Skills">
            <dl className="space-y-4">
              {focusGroups.map((group) => (
                <div key={group.slug}>
                  <dt className="text-text font-medium">{group.name}</dt>
                  <dd className="text-text-muted text-[0.9375rem]">
                    {group.tools.map((tool) => tool.name).join(", ")}
                  </dd>
                </div>
              ))}
            </dl>
          </ResumeSection>
        ) : null}
      </div>
    </Container>
  );
}
