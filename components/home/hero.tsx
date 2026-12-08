import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { HeroSettings } from "@/lib/content/settings";
import type { ProjectSummary } from "@/lib/content/types";
import { constellationNodes } from "@/lib/projects/constellation";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { Eyebrow } from "@/components/ui/section-heading";
import { ConstellationPoster } from "./constellation-poster";
import { SystemsConstellation } from "./systems-constellation";

/**
 * Hero (spec §5.2). Copy comes from site_settings.hero and is plain server-rendered
 * HTML, so it never waits for the 3D scene. On small screens the headline and both
 * actions come before the constellation (spec §9). When the Systems Universe is
 * switched on, an explicit link to it follows the constellation; it never
 * prefetches, so the universe's code stays off the home page.
 */
export function Hero({
  hero,
  projects,
  hasResume,
  universe,
}: {
  hero: HeroSettings;
  projects: ProjectSummary[];
  hasResume: boolean;
  universe: boolean;
}) {
  const nodes = constellationNodes(projects);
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
          <SystemsConstellation nodes={nodes} poster={<ConstellationPoster nodes={nodes} />} />
          {universe ? (
            <p className="mt-4 text-center">
              <Link
                href="/universe"
                prefetch={false}
                className="text-accent hover:text-focus inline-flex min-h-11 items-center gap-1.5 text-sm font-medium transition-colors duration-[var(--motion-quick)]"
              >
                Enter the Systems Universe
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </p>
          ) : null}
        </div>
      </Container>
    </section>
  );
}
