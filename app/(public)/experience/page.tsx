import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isExperienceShown } from "@/lib/content/navigation";
import { getPublishedExperience, getSiteSettings } from "@/lib/content/queries";
import { formatMonthRange } from "@/lib/dates";
import { pageMetadata } from "@/lib/seo";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { TagList } from "@/components/ui/tag";

export const metadata: Metadata = pageMetadata({
  title: "Experience",
  description: "Professional experience of Taufeeq Ahmad.",
  path: "/experience",
});

const TYPE_LABELS: Record<string, string> = {
  employment: "Employment",
  internship: "Internship",
  contract: "Contract",
  freelance: "Freelance",
  volunteer: "Volunteer",
  other: "Other",
};

/**
 * Decision D2: this page exists only when the `sections.experience` setting is
 * on AND at least one genuine entry is published. Otherwise it is a 404, and it
 * is never linked from the navigation.
 */
export default async function ExperiencePage() {
  const [settings, entries] = await Promise.all([getSiteSettings(), getPublishedExperience()]);
  if (!isExperienceShown(settings.sections.experience, entries.length)) notFound();

  return (
    <Container className="py-16 md:py-24">
      <SectionHeading level={1} eyebrow="Experience" title="Experience" />
      <ol className="border-border mt-12 space-y-10 border-l pl-6 sm:pl-8">
        {entries.map((entry) => (
          <li key={entry.id} className="relative">
            <span
              aria-hidden="true"
              className="bg-accent absolute top-2.5 -left-[29px] size-2.5 rounded-full sm:-left-[37px]"
            />
            <p className="text-text-subtle font-mono text-xs tracking-[0.08em]">
              {formatMonthRange(entry.startDate, entry.endDate, entry.isCurrent)} ·{" "}
              {TYPE_LABELS[entry.employmentType] ?? entry.employmentType}
            </p>
            <h2 className="mt-2 text-[1.45rem] font-semibold">
              {entry.roleTitle} · {entry.organization}
            </h2>
            {entry.location ? <p className="text-text-subtle text-sm">{entry.location}</p> : null}
            {entry.description ? (
              <p className="text-text-muted mt-4 max-w-[68ch]">{entry.description}</p>
            ) : null}
            {entry.achievements.length > 0 ? (
              <ul className="text-text-muted marker:text-accent mt-4 max-w-[68ch] list-disc space-y-2 pl-5">
                {entry.achievements.map((achievement) => (
                  <li key={achievement}>{achievement}</li>
                ))}
              </ul>
            ) : null}
            <TagList tags={entry.technologies} label="Technologies" className="mt-4" />
          </li>
        ))}
      </ol>
    </Container>
  );
}
