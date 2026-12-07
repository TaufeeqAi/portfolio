"use client";

import { ChevronRight } from "lucide-react";
import { GuardedLink } from "./guarded-link";

/** Breadcrumb for admin pages; its links respect the unsaved-changes guard. */
export function AdminBreadcrumb({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="text-text-subtle flex flex-wrap items-center gap-1.5 text-sm">
        {items.map((item, index) => (
          <li key={`${index}-${item.label}`} className="flex items-center gap-1.5">
            {index > 0 ? <ChevronRight aria-hidden="true" className="size-3.5" /> : null}
            {item.href ? (
              <GuardedLink
                href={item.href}
                className="hover:text-text inline-flex min-h-11 items-center"
              >
                {item.label}
              </GuardedLink>
            ) : (
              <span aria-current="page" className="text-text-muted">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
