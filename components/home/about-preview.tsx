import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { firstParagraph } from "@/lib/prose";
import type { Education, Profile } from "@/lib/content/types";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { formatYearRange } from "@/lib/dates";

/** About preview (spec §8 C): short intro, education, and current interests; both columns reveal on scroll. */
export function AboutPreview({ profile, education }: { profile: Profile; education: Education[] }) {
  const intro = firstParagraph(profile.bio) || profile.summary;
  const primary = education[0];
  return (
    <section
      aria-labelledby="about-heading"
      className="bg-bg-soft border-border border-y py-20 md:py-28"
    >
      <Container className="grid gap-12 lg:grid-cols-12">
        <div data-reveal className="lg:col-span-7">
          <SectionHeading
            id="about-heading"
            eyebrow="About"
            title="A Data Science graduate building AI systems end to end."
          />
          <p className="text-text-muted mt-6 max-w-[62ch] text-lg leading-relaxed">{intro}</p>
          <Link
            href="/about"
            className="text-accent hover:text-focus mt-8 inline-flex min-h-11 items-center gap-2 text-sm font-medium"
          >
            Read more about me
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
        <dl data-reveal className="space-y-8 lg:col-span-5 lg:pt-14">
          {primary ? (
            <div>
              <dt className="text-text-subtle font-mono text-xs tracking-[0.14em] uppercase">
                Education
              </dt>
              <dd className="mt-3">
                <span className="text-text block font-medium">
                  {primary.qualification}
                  {primary.field ? `, ${primary.field}` : ""}
                </span>
                <span className="text-text-muted block text-sm">
                  {primary.institution}
                  {formatYearRange(primary.startDate, primary.endDate)
                    ? ` · ${formatYearRange(primary.startDate, primary.endDate)}`
                    : ""}
                </span>
              </dd>
            </div>
          ) : null}
          {profile.interests.length > 0 ? (
            <div>
              <dt className="text-text-subtle font-mono text-xs tracking-[0.14em] uppercase">
                Current interests
              </dt>
              <dd className="mt-3">
                <ul className="flex flex-wrap gap-2">
                  {profile.interests.map((interest) => (
                    <li
                      key={interest}
                      className="border-border text-text-muted rounded-full border px-3 py-1 text-sm"
                    >
                      {interest}
                    </li>
                  ))}
                </ul>
                <p className="text-text-subtle mt-3 text-xs">Interests, not completed research.</p>
              </dd>
            </div>
          ) : null}
        </dl>
      </Container>
    </section>
  );
}
