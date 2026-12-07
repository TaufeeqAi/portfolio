import type { Metadata } from "next";
import Image from "next/image";
import { getEducation, getFocusGroups, getProfile, getSocialLinks } from "@/lib/content/queries";
import { formatMonthRange } from "@/lib/dates";
import { pageMetadata, personJsonLd } from "@/lib/seo";
import { JsonLd } from "@/components/content/json-ld";
import { focusIntro, TechnicalFocus } from "@/components/content/technical-focus";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { Prose } from "@/components/ui/prose";
import { SectionHeading } from "@/components/ui/section-heading";

export const metadata: Metadata = pageMetadata({
  title: "About",
  description:
    "Background, education, technical focus, and current interests of Taufeeq Ahmad, an AI engineer building agentic, voice, and retrieval systems.",
  path: "/about",
  type: "profile",
});

export default async function AboutPage() {
  const [profile, education, focusGroups, links] = await Promise.all([
    getProfile(),
    getEducation(),
    getFocusGroups(),
    getSocialLinks(),
  ]);
  const github = links.find((link) => link.iconKey === "github");

  return (
    <>
      <JsonLd
        data={personJsonLd({
          name: profile.name,
          description: profile.headline,
          sameAs: links.map((link) => link.url).filter((url) => url.startsWith("https://")),
          alumniOf: education.map((entry) => entry.institution),
        })}
      />
      <Container className="py-16 md:py-24">
        <div className="flex flex-col-reverse gap-8 md:flex-row md:items-start md:justify-between">
          <SectionHeading level={1} eyebrow="About" title={profile.name} intro={profile.headline} />
          {profile.avatar ? (
            <Image
              src={profile.avatar.src}
              alt={profile.avatar.alt}
              width={320}
              height={320}
              sizes="10rem"
              className="border-border size-32 shrink-0 rounded-[var(--radius-card)] border object-cover md:size-40"
            />
          ) : null}
        </div>
        {profile.bio ? <Prose text={profile.bio} className="mt-10 text-lg" /> : null}
        <div className="mt-10 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/resume">{profile.resumeUrl ? "Download résumé" : "Résumé"}</ButtonLink>
          {github ? (
            <ButtonLink href={github.url} variant="secondary" external>
              GitHub
            </ButtonLink>
          ) : null}
        </div>
      </Container>

      {education.length > 0 ? (
        <section
          aria-labelledby="education-heading"
          className="border-border border-t py-16 md:py-20"
        >
          <Container>
            <SectionHeading id="education-heading" eyebrow="Education" title="Education" />
            <ol className="mt-10 space-y-6">
              {education.map((entry) => (
                <li
                  key={entry.id}
                  className="border-border bg-surface rounded-[var(--radius-card)] border p-6 sm:p-7"
                >
                  <h3 className="text-[1.35rem] font-semibold">
                    {entry.qualification}
                    {entry.field ? `, ${entry.field}` : ""}
                  </h3>
                  <p className="text-text-muted mt-2">
                    {entry.institution}
                    {entry.location ? ` · ${entry.location}` : ""}
                  </p>
                  {entry.startDate || entry.endDate ? (
                    <p className="text-text-subtle mt-1 font-mono text-xs tracking-[0.08em]">
                      {formatMonthRange(entry.startDate, entry.endDate)}
                    </p>
                  ) : null}
                  {entry.details ? (
                    <p className="text-text-muted mt-4 max-w-[68ch]">{entry.details}</p>
                  ) : null}
                </li>
              ))}
            </ol>
          </Container>
        </section>
      ) : null}

      {focusGroups.length > 0 ? (
        <section aria-labelledby="focus-heading" className="border-border border-t py-16 md:py-20">
          <Container>
            <SectionHeading
              id="focus-heading"
              eyebrow="Stack"
              title="Technical focus"
              intro={focusIntro(focusGroups)}
            />
            <TechnicalFocus groups={focusGroups} className="mt-10" />
          </Container>
        </section>
      ) : null}

      {profile.interests.length > 0 ? (
        <section
          aria-labelledby="interests-heading"
          className="border-border border-t py-16 md:py-20"
        >
          <Container>
            <SectionHeading
              id="interests-heading"
              eyebrow="Interests"
              title="Current interests"
              intro="Topics I read about and want to work on. They are interests, not completed research or publications."
            />
            <ul className="mt-8 flex flex-wrap gap-3">
              {profile.interests.map((interest) => (
                <li
                  key={interest}
                  className="border-border text-text rounded-full border px-4 py-2"
                >
                  {interest}
                </li>
              ))}
            </ul>
          </Container>
        </section>
      ) : null}
    </>
  );
}
