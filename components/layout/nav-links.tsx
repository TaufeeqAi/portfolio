"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavItem } from "@/lib/content/navigation";

function isActive(pathname: string | null, href: string): boolean {
  return pathname !== null && (pathname === href || pathname.startsWith(`${href}/`));
}

/**
 * Desktop primary navigation. On the homepage "Work" jumps to the Selected Work
 * section (decision D1); everywhere else it opens /projects.
 * `pathname` null renders neutral links (no active state).
 */
export function NavList({ items, pathname }: { items: NavItem[]; pathname: string | null }) {
  return (
    <ul className="flex items-center gap-7">
      {items.map((item) => {
        const active = isActive(pathname, item.href);
        const href = pathname === "/" && item.href === "/projects" ? "/#work" : item.href;
        return (
          <li key={item.href}>
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className="text-text-muted hover:text-text aria-[current=page]:text-text decoration-accent py-2 text-sm underline-offset-[10px] transition-colors duration-[var(--motion-quick)] aria-[current=page]:underline aria-[current=page]:decoration-2"
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function NavLinks({ items }: { items: NavItem[] }) {
  return <NavList items={items} pathname={usePathname()} />;
}
