import Link from "next/link";
import { site } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="border-border border-t">
      <div className="text-text-subtle mx-auto flex max-w-[1240px] flex-col gap-4 px-5 py-10 text-sm sm:flex-row sm:items-center sm:justify-between md:px-10 lg:px-16">
        <p>© {site.name}</p>
        <ul className="flex flex-wrap gap-5">
          <li>
            <a href={site.links.github} className="hover:text-text">
              GitHub
            </a>
          </li>
          <li>
            <a href={site.links.linkedin} className="hover:text-text">
              LinkedIn
            </a>
          </li>
          <li>
            <Link href="/privacy" className="hover:text-text">
              Privacy
            </Link>
          </li>
        </ul>
      </div>
    </footer>
  );
}
