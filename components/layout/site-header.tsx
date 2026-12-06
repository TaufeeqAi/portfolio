import Link from "next/link";
import { site } from "@/lib/site";

export function SiteHeader() {
  return (
    <header className="border-border bg-bg/85 sticky top-0 z-40 border-b backdrop-blur">
      <div className="mx-auto flex h-[72px] max-w-[1240px] items-center justify-between gap-6 px-5 md:px-10 lg:px-16">
        <Link href="/" className="font-display text-sm font-semibold tracking-[0.18em] uppercase">
          {site.name}
        </Link>
        <nav aria-label="Primary" className="flex items-center gap-1 sm:gap-4">
          <ul className="hidden items-center gap-6 sm:flex">
            {site.nav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="text-text-muted hover:text-text text-sm transition-colors duration-[var(--motion-quick)]"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <Link
            href="/resume"
            className="border-accent/40 text-accent hover:bg-accent-soft rounded-full border px-4 py-2 text-sm font-medium transition-colors duration-[var(--motion-quick)]"
          >
            Résumé
          </Link>
        </nav>
      </div>
    </header>
  );
}
