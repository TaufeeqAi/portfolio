import type { Metadata } from "next";
import {
  getEducation,
  getFocusGroups,
  getProfile,
  getPublishedProjects,
  getSiteSettings,
  getSocialLinks,
} from "@/lib/content/queries";
import { isContactFormEnabled } from "@/lib/contact/store";
import { pageMetadata, personJsonLd } from "@/lib/seo";
import { site } from "@/lib/site";
import { JsonLd } from "@/components/content/json-ld";
import { focusIntro, TechnicalFocus } from "@/components/content/technical-focus";
import { AboutPreview } from "@/components/home/about-preview";
import { ContactCta } from "@/components/home/contact-cta";
import { Hero } from "@/components/home/hero";
import { SelectedWork } from "@/components/home/selected-work";
import { ScrollReveal } from "@/components/motion/scroll-reveal";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";

/** The description is editable in the admin (Settings → Search and sharing). */
export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  return pageMetadata({
    absoluteTitle: `${site.name} — ${site.role}`,
    description: settings.seo.description,
    path: "/",
    type: "profile",
  });
}

export default async function HomePage() {
  const [settings, projects, focusGroups, profile, education, links] = await Promise.all([
    getSiteSettings(),
    getPublishedProjects(),
    getFocusGroups(),
    getProfile(),
    getEducation(),
    getSocialLinks(),
  ]);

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
      <Hero
        hero={settings.hero}
        projects={projects}
        hasResume={profile.resumeUrl !== null}
        universe={settings.sections.universe}
      />
      {/* Below the hero, sections reveal in reading order as they scroll into view. */}
      <ScrollReveal>
        <SelectedWork projects={projects} />
        {focusGroups.length > 0 ? (
          <section aria-labelledby="focus-heading" className="pb-20 md:pb-28">
            <Container>
              <SectionHeading
                id="focus-heading"
                reveal
                eyebrow="Stack"
                title="Technical focus"
                intro={focusIntro(focusGroups)}
              />
              <TechnicalFocus groups={focusGroups} reveal className="mt-12" />
            </Container>
          </section>
        ) : null}
        <AboutPreview profile={profile} education={education} />
        <ContactCta
          email={profile.contactEmail}
          links={links}
          formEnabled={isContactFormEnabled()}
        />
      </ScrollReveal>
    </>
  );
}
