import Link from "next/link";
import { Suspense } from "react";
import { buildNavItems, isExperienceShown } from "@/lib/content/navigation";
import { getPublishedExperience, getSiteSettings } from "@/lib/content/queries";
import { site } from "@/lib/site";
import { Container } from "@/components/ui/container";
import { MobileMenu } from "./mobile-menu";
import { NavLinks, NavList } from "./nav-links";

/** Small geometric node mark next to the wordmark (spec §4). */
function NodeMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="size-5 shrink-0">
      <circle cx="12" cy="12" r="3.25" className="fill-accent" />
      <circle cx="12" cy="12" r="7.5" className="stroke-accent/60 fill-none" strokeWidth="1.25" />
      <circle cx="20" cy="6" r="1.75" className="fill-secondary" />
      <circle cx="4.5" cy="18" r="1.75" className="fill-text-subtle" />
    </svg>
  );
}

/**
 * Sticky site header. `highlightActive` is off on pages served for a different
 * URL (the 404 page), where the server can't know the browser's path. The
 * links come from cached content, so a settings change updates every page.
 */
export async function SiteHeader({ highlightActive = true }: { highlightActive?: boolean }) {
  const [settings, experience] = await Promise.all([getSiteSettings(), getPublishedExperience()]);
  const items = buildNavItems(isExperienceShown(settings.sections.experience, experience.length));
  return (
    <header className="border-border bg-bg/85 sticky top-0 z-40 border-b backdrop-blur-md">
      <Container className="flex h-[72px] items-center justify-between gap-6">
        <Link
          href="/"
          className="font-display flex min-h-11 items-center gap-2.5 text-sm font-semibold tracking-[0.18em] uppercase"
        >
          <NodeMark />
          {site.name}
        </Link>
        <div className="flex items-center gap-2 md:gap-8">
          <nav aria-label="Primary" className="hidden md:block">
            {highlightActive ? (
              <Suspense fallback={<NavList items={items} pathname={null} />}>
                <NavLinks items={items} />
              </Suspense>
            ) : (
              <NavList items={items} pathname={null} />
            )}
          </nav>
          <Link
            href="/resume"
            className="border-accent/40 text-accent hover:bg-accent-soft inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-medium transition-colors duration-[var(--motion-quick)]"
          >
            Résumé
          </Link>
          <MobileMenu items={items} />
        </div>
      </Container>
    </header>
  );
}
