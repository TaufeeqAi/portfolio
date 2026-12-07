import Link from "next/link";
import { ArrowUpRight, FileText, Mail } from "lucide-react";
import type { SocialLink } from "@/lib/content/types";

/** Email (only when one is published), social links, and the résumé. */
export function ContactMethods({ email, links }: { email: string | null; links: SocialLink[] }) {
  const external = links.filter((link) => link.iconKey !== "email");
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {email ? (
        <li>
          <a href={`mailto:${email}`} className={itemClass}>
            <Mail aria-hidden="true" className="text-accent size-5" />
            <span>
              <span className="text-text block font-medium">Email</span>
              <span className="text-text-muted text-sm break-all">{email}</span>
            </span>
          </a>
        </li>
      ) : null}
      {external.map((link) => (
        <li key={link.url}>
          <a href={link.url} rel="me noreferrer" className={itemClass}>
            <ArrowUpRight aria-hidden="true" className="text-accent size-5" />
            <span>
              <span className="text-text block font-medium">{link.label}</span>
              <span className="text-text-muted text-sm break-all">{displayUrl(link.url)}</span>
            </span>
          </a>
        </li>
      ))}
      <li>
        <Link href="/resume" className={itemClass}>
          <FileText aria-hidden="true" className="text-accent size-5" />
          <span>
            <span className="text-text block font-medium">Résumé</span>
            <span className="text-text-muted text-sm">Education, projects, and skills</span>
          </span>
        </Link>
      </li>
    </ul>
  );
}

const itemClass =
  "border-border bg-surface hover:bg-surface-raised flex min-h-16 items-center gap-4 rounded-[var(--radius-card)] border p-4 transition-colors duration-[var(--motion-quick)]";

function displayUrl(url: string): string {
  return url.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, "");
}
