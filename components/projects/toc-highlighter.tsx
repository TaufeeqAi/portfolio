"use client";

import { useEffect } from "react";

/**
 * Marks the case-study section currently in view in both tables of contents
 * (aria-current="location"). Progressive enhancement: without JavaScript the
 * contents are plain in-page links.
 */
export function TocHighlighter({ sectionIds }: { sectionIds: string[] }) {
  const key = sectionIds.join(",");

  useEffect(() => {
    const ids = key.split(",").filter(Boolean);
    const sections = ids
      .map((id) => document.getElementById(id))
      .filter((element): element is HTMLElement => element !== null);
    if (sections.length === 0 || !("IntersectionObserver" in window)) return;

    const inView = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) inView.add(entry.target.id);
          else inView.delete(entry.target.id);
        }
        const current = ids.find((id) => inView.has(id));
        if (!current) return;
        for (const link of document.querySelectorAll<HTMLAnchorElement>("a[data-toc-link]")) {
          if (link.dataset.tocLink === current) link.setAttribute("aria-current", "location");
          else link.removeAttribute("aria-current");
        }
      },
      // A section counts as current while it crosses the upper part of the viewport.
      { rootMargin: "-96px 0px -55% 0px" },
    );
    for (const section of sections) observer.observe(section);
    return () => observer.disconnect();
  }, [key]);

  return null;
}
