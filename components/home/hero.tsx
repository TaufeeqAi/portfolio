import type { HeroSettings } from "@/lib/content/settings";
import type { ProjectSummary } from "@/lib/content/types";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { Eyebrow } from "@/components/ui/section-heading";
import { ConstellationPoster } from "./constellation-poster";

/**
 * Hero (spec §5.2). Copy comes from site_settings.hero. On small screens the
 * headline and both actions come before the poster (spec §9).
 */
export function Hero({
  hero,
  projects,
  hasResume,
}: {
  hero: HeroSettings;
  projects: ProjectSummary[];
  hasResume: boolean;
}) {
  return (
    <section aria-labelledby="hero-heading" className="relative overflow-hidden">
      <Container className="grid items-center gap-12 pt-14 pb-12 md:pt-24 md:pb-20 lg:grid-cols-12 lg:gap-10 lg:pb-28">
        <div className="lg:col-span-6">
          <Eyebrow>{hero.eyebrow}</Eyebrow>
          <h1
            id="hero-heading"
            className="mt-6 text-[clamp(2.5rem,10vw,3.25rem)] leading-[1.02] font-semibold md:text-[clamp(3rem,4.4vw,4.25rem)]"
          >
            {hero.headline}
          </h1>
          <p className="text-text-muted mt-7 max-w-[60ch] text-[1.0625rem] leading-relaxed text-pretty md:text-lg">
            {hero.lead}
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="#work">Explore selected work</ButtonLink>
            <ButtonLink href="/resume" variant="secondary">
              {hasResume ? "Download résumé" : "Résumé"}
            </ButtonLink>
          </div>
          {hero.availability ? (
            <p className="text-text-subtle mt-6 text-sm">{hero.availability}</p>
          ) : null}
          {hero.techLine ? (
            <p className="text-text-subtle mt-8 font-mono text-xs tracking-[0.08em]">
              {hero.techLine}
            </p>
          ) : null}
        </div>
        <div className="lg:col-span-6">
          <ConstellationPoster projects={projects} />
        </div>
      </Container>
    </section>
  );
}
