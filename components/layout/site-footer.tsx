import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getSiteSettings, getSocialLinks } from "@/lib/content/queries";
import { site } from "@/lib/site";
import { Container } from "@/components/ui/container";

export async function SiteFooter() {
  const [links, settings] = await Promise.all([getSocialLinks(), getSiteSettings()]);
  return (
    <footer className="border-border border-t">
      <Container className="text-text-subtle flex flex-col gap-6 py-10 text-sm sm:flex-row sm:items-center sm:justify-between">
        <p>© {site.name} · Built with Next.js and Supabase</p>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {links.map((link) => (
              <li key={link.url}>
                <a
                  href={link.url}
                  rel="me noreferrer"
                  className="hover:text-text inline-flex min-h-11 items-center gap-1"
                >
                  {link.label}
                  <ArrowUpRight aria-hidden="true" className="size-3.5" />
                </a>
              </li>
            ))}
            <li>
              <Link href="/resume" className="hover:text-text inline-flex min-h-11 items-center">
                Résumé
              </Link>
            </li>
            {settings.sections.universe ? (
              <li>
                {/* Opt-in and heavy: never prefetched from the pages that link to it. */}
                <Link
                  href="/universe"
                  prefetch={false}
                  className="hover:text-text inline-flex min-h-11 items-center"
                >
                  Systems Universe
                </Link>
              </li>
            ) : null}
            <li>
              <Link href="/privacy" className="hover:text-text inline-flex min-h-11 items-center">
                Privacy
              </Link>
            </li>
          </ul>
        </nav>
      </Container>
    </footer>
  );
}
