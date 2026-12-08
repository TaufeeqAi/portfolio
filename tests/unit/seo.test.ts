import { describe, expect, it } from "vitest";
import {
  SITE_OG_IMAGE,
  caseStudyJsonLd,
  jsonLdString,
  pageMetadata,
  personJsonLd,
} from "@/lib/seo";
import { publicStorageUrl } from "@/lib/storage";

describe("jsonLdString", () => {
  it("escapes < so stored text cannot close the script tag", () => {
    const output = jsonLdString({ name: "</script><script>alert(1)</script>" });
    expect(output).not.toContain("<");
    expect(JSON.parse(output)).toEqual({ name: "</script><script>alert(1)</script>" });
  });
});

describe("personJsonLd", () => {
  it("lists identity links and education, and no employer", () => {
    const data = personJsonLd({
      name: "Taufeeq Ahmad",
      description: "AI Engineer",
      sameAs: ["https://github.com/TaufeeqAi"],
      alumniOf: ["Maharishi University of Information Technology"],
    });
    expect(data["@type"]).toBe("Person");
    expect(data.alumniOf).toEqual([
      { "@type": "CollegeOrUniversity", name: "Maharishi University of Information Technology" },
    ]);
    expect(data).not.toHaveProperty("worksFor");
    expect(data).not.toHaveProperty("jobTitle");
  });
});

describe("caseStudyJsonLd", () => {
  it("describes the page and its place in the site, with no dates, ratings or organisations", () => {
    const data = caseStudyJsonLd({
      slug: "emma",
      title: "EMMA",
      description: "A voice receptionist prototype.",
      keywords: ["LangGraph", "LiveKit"],
    });
    const [work, breadcrumb] = data["@graph"];
    expect(work).toMatchObject({
      "@type": "CreativeWork",
      name: "EMMA",
      keywords: "LangGraph, LiveKit",
      author: { "@type": "Person", name: "Taufeeq Ahmad" },
    });
    expect(JSON.stringify(work)).toMatch(/\/projects\/emma"/);
    expect(breadcrumb).toMatchObject({ "@type": "BreadcrumbList" });
    const text = JSON.stringify(data);
    for (const claim of ["datePublished", "aggregateRating", "publisher", "worksFor"]) {
      expect(text).not.toContain(claim);
    }
  });

  it("leaves keywords out when there are none", () => {
    const [work] = caseStudyJsonLd({ slug: "x", title: "X", description: "", keywords: [] })[
      "@graph"
    ];
    expect(work).not.toHaveProperty("keywords");
  });
});

describe("pageMetadata", () => {
  it("sets the canonical path and complete social cards", () => {
    const metadata = pageMetadata({ title: "About", description: "Bio", path: "/about" });
    expect(metadata.title).toBe("About");
    expect(metadata.alternates?.canonical).toBe("/about");
    expect(metadata.openGraph).toMatchObject({
      title: "About · Taufeeq Ahmad",
      description: "Bio",
      url: "/about",
      images: [SITE_OG_IMAGE],
    });
    expect(metadata.twitter).toMatchObject({
      card: "summary_large_image",
      title: "About · Taufeeq Ahmad",
    });
  });

  it("leaves images unset for routes with their own opengraph-image file", () => {
    const metadata = pageMetadata({
      title: "EMMA",
      description: "Tagline",
      path: "/projects/emma",
      image: "colocated",
    });
    expect(metadata.openGraph).not.toHaveProperty("images");
  });

  it("uses an absolute title for the home page", () => {
    expect(pageMetadata({ absoluteTitle: "Home", description: "", path: "/" }).title).toEqual({
      absolute: "Home",
    });
  });
});

describe("publicStorageUrl", () => {
  it("builds the public object URL and encodes each segment", () => {
    expect(publicStorageUrl("https://abc.supabase.co/", "project-media", "/emma/cover.webp")).toBe(
      "https://abc.supabase.co/storage/v1/object/public/project-media/emma/cover.webp",
    );
    expect(publicStorageUrl("https://abc.supabase.co", "site-assets", "a b/../c?.pdf")).toBe(
      "https://abc.supabase.co/storage/v1/object/public/site-assets/a%20b/c%3F.pdf",
    );
  });
});
