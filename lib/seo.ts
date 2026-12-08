import type { Metadata } from "next";
import { site } from "@/lib/site";

/** The site-wide card from app/opengraph-image.tsx. */
export const SITE_OG_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: `${site.name} — ${site.role}`,
} as const;

type PageMetadataInput = {
  /** Short page title; the root layout's template appends the site name. */
  title?: string;
  /** Full title for the home page, used as-is. */
  absoluteTitle?: string;
  description: string;
  /** Canonical path, e.g. "/projects/emma". */
  path: string;
  /**
   * "site" points social cards at the site-wide image. "colocated" leaves
   * images unset so a route's own opengraph-image file is used (project pages).
   */
  image?: "site" | "colocated";
  type?: "website" | "article" | "profile";
};

/**
 * Metadata for a public page. Next merges metadata shallowly, so a page that
 * sets `openGraph` replaces the layout's object entirely: this helper always
 * sets every field the social cards need.
 */
export function pageMetadata({
  title,
  absoluteTitle,
  description,
  path,
  image = "site",
  type = "website",
}: PageMetadataInput): Metadata {
  const fullTitle = absoluteTitle ?? (title ? `${title} · ${site.name}` : site.name);
  const images = image === "site" ? { images: [SITE_OG_IMAGE] } : {};
  return {
    title: absoluteTitle ? { absolute: absoluteTitle } : title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type,
      siteName: site.name,
      url: path,
      title: fullTitle,
      description,
      ...images,
    },
    twitter: { card: "summary_large_image", title: fullTitle, description },
  };
}

/**
 * Serialises JSON-LD for a <script type="application/ld+json"> tag. `<` is
 * escaped so text from the database can't close the script element.
 */
export function jsonLdString(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

type PersonInput = {
  name: string;
  description: string;
  sameAs: string[];
  alumniOf: string[];
};

/**
 * schema.org Person (docs/information-architecture.md §6): name, url, sameAs and
 * alumniOf only. No employer or organisation claims while there is no employment.
 */
export function personJsonLd({ name, description, sameAs, alumniOf }: PersonInput) {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name,
    url: site.url,
    description,
    sameAs,
    alumniOf: alumniOf.map((school) => ({ "@type": "CollegeOrUniversity", name: school })),
  };
}

type CaseStudyInput = {
  slug: string;
  title: string;
  description: string;
  keywords: string[];
};

/**
 * schema.org data for a case study: the page as a piece of writing by the site's
 * owner, and where it sits in the site. It restates what the page shows and
 * nothing more: no ratings, dates or organisations.
 */
export function caseStudyJsonLd({ slug, title, description, keywords }: CaseStudyInput) {
  const url = new URL(`/projects/${slug}`, site.url).toString();
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CreativeWork",
        "@id": url,
        url,
        name: title,
        description,
        ...(keywords.length > 0 ? { keywords: keywords.join(", ") } : {}),
        author: { "@type": "Person", name: site.name, url: site.url },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Work",
            item: new URL("/projects", site.url).toString(),
          },
          { "@type": "ListItem", position: 2, name: title, item: url },
        ],
      },
    ],
  };
}
