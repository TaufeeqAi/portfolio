import { afterEach, describe, expect, it, vi } from "vitest";
import { isPreviewDeployment, resolveSiteUrl } from "@/lib/site-url";
import {
  attributes,
  jsonLdTypes,
  maxAge,
  optimizedImageUrls,
  parseHead,
  parseRobots,
  pdfLinks,
  policyProblems,
  scriptUrls,
  sitemapLocations,
} from "../../scripts/lib/live-checks.mts";
import { contentSecurityPolicy } from "@/lib/security/headers";

vi.mock("server-only", () => ({}));

describe("the site's own address", () => {
  it("is the local server when nothing is configured", () => {
    expect(resolveSiteUrl({})).toBe("http://localhost:3000");
  });

  it("is NEXT_PUBLIC_SITE_URL, cut down to its origin", () => {
    expect(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: "https://example.com/" })).toBe(
      "https://example.com",
    );
    expect(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: " https://example.com/about?x=1 " })).toBe(
      "https://example.com",
    );
  });

  it("falls back to the production domain Vercel reports", () => {
    expect(
      resolveSiteUrl({
        NEXT_PUBLIC_VERCEL_ENV: "production",
        NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL: "portfolio.example",
        NEXT_PUBLIC_VERCEL_URL: "portfolio-abc123.vercel.app",
      }),
    ).toBe("https://portfolio.example");
  });

  it("prefers the configured address in production", () => {
    expect(
      resolveSiteUrl({
        NEXT_PUBLIC_SITE_URL: "https://www.example.com",
        NEXT_PUBLIC_VERCEL_ENV: "production",
        NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL: "example.com",
      }),
    ).toBe("https://www.example.com");
  });

  it("is a preview's own address, whatever else is configured", () => {
    const preview = {
      NEXT_PUBLIC_SITE_URL: "https://example.com",
      NEXT_PUBLIC_VERCEL_ENV: "preview",
      NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL: "example.com",
      NEXT_PUBLIC_VERCEL_URL: "portfolio-abc123.vercel.app",
    };
    expect(resolveSiteUrl(preview)).toBe("https://portfolio-abc123.vercel.app");
    expect(
      resolveSiteUrl({ ...preview, NEXT_PUBLIC_VERCEL_BRANCH_URL: "portfolio-git-fix.vercel.app" }),
    ).toBe("https://portfolio-git-fix.vercel.app");
    expect(isPreviewDeployment(preview)).toBe(true);
    expect(isPreviewDeployment({ NEXT_PUBLIC_VERCEL_ENV: "production" })).toBe(false);
    expect(isPreviewDeployment({})).toBe(false);
  });

  it("refuses a value that is not an address, naming the variable", () => {
    expect(() => resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: "example.com" })).toThrow(
      /NEXT_PUBLIC_SITE_URL must be a full address/,
    );
    expect(() => resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: "ftp://example.com" })).toThrow(
      /NEXT_PUBLIC_SITE_URL/,
    );
  });
});

describe("the contact form on a preview deployment", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is on with a secret key, and off on a preview even with one", async () => {
    const { isContactFormEnabled } = await import("@/lib/contact/store");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
    vi.stubEnv("SUPABASE_SECRET_KEY", `sb_secret_${"x".repeat(30)}`);
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    expect(isContactFormEnabled()).toBe(true);
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "preview");
    expect(isContactFormEnabled()).toBe(false);
  });
});

const PAGE = `<!DOCTYPE html><html lang="en" class="a"><head>
<title>Work · Example &amp; Co</title>
<meta name="description" content="What I&#x27;ve built."/>
<link rel="canonical" href="https://example.com/projects"/>
<meta property="og:image" content="https://example.com/opengraph-image"/>
<meta name="twitter:card" content="summary_large_image"/>
<link rel="preload" as="script" href="/_next/static/chunks/a.js"/>
<link rel="preload" as="font" href="/_next/static/media/f.woff2"/>
<script src="/_next/static/chunks/a.js" async=""></script>
<script src="/_next/static/chunks/b.js" async=""></script>
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"CreativeWork"},{"@type":"BreadcrumbList"}]}</script>
<script type="application/ld+json">{not json</script>
</head><body>
<img alt="" src="/_next/image?url=https%3A%2F%2Fp.supabase.co%2Fa.webp&amp;w=1200&amp;q=75"
  srcset="/_next/image?url=https%3A%2F%2Fp.supabase.co%2Fa.webp&amp;w=640&amp;q=75 640w, /_next/image?url=https%3A%2F%2Fp.supabase.co%2Fa.webp&amp;w=1200&amp;q=75 1200w"/>
<img alt="" src="/images/plain.png"/>
<a href="https://p.supabase.co/storage/v1/object/public/documents/cv.pdf">Résumé</a>
<a href="/about">About</a>
</body></html>`;

describe("reading a deployed page", () => {
  it("reads a tag's attributes and decodes them", () => {
    expect(attributes(`<a HREF="/x?a=1&amp;b=2" data-x='y'>`)).toEqual({
      href: "/x?a=1&b=2",
      "data-x": "y",
    });
  });

  it("reads the head", () => {
    const head = parseHead(PAGE);
    expect(head).toMatchObject({
      lang: "en",
      title: "Work · Example & Co",
      description: "What I've built.",
      canonical: "https://example.com/projects",
      robots: null,
      social: {
        "og:image": "https://example.com/opengraph-image",
        "twitter:card": "summary_large_image",
      },
    });
    expect(head.jsonLd).toHaveLength(2);
    expect(head.jsonLd[1]).toBeNull();
    expect(jsonLdTypes(head.jsonLd)).toEqual(["CreativeWork", "BreadcrumbList"]);
  });

  it("reads a robots tag", () => {
    expect(parseHead(`<meta name="robots" content="NOINDEX, nofollow"/>`).robots).toBe(
      "noindex, nofollow",
    );
  });

  it("lists the scripts a page loads, once each, and not its fonts", () => {
    expect(scriptUrls(PAGE, "https://example.com")).toEqual([
      "https://example.com/_next/static/chunks/a.js",
      "https://example.com/_next/static/chunks/b.js",
    ]);
  });

  it("lists optimizer images from src and srcset, and PDF links", () => {
    expect(optimizedImageUrls(PAGE, "https://example.com")).toEqual([
      "https://example.com/_next/image?url=https%3A%2F%2Fp.supabase.co%2Fa.webp&w=1200&q=75",
      "https://example.com/_next/image?url=https%3A%2F%2Fp.supabase.co%2Fa.webp&w=640&q=75",
    ]);
    expect(pdfLinks(PAGE, "https://example.com")).toEqual([
      "https://p.supabase.co/storage/v1/object/public/documents/cv.pdf",
    ]);
  });

  it("reads a sitemap", () => {
    expect(
      sitemapLocations(
        "<urlset><url><loc>https://example.com/</loc></url><url><loc> https://example.com/a?x=1&amp;y=2 </loc></url></urlset>",
      ),
    ).toEqual(["https://example.com/", "https://example.com/a?x=1&y=2"]);
  });

  it("reads the rules robots.txt gives every crawler", () => {
    const rules = parseRobots(
      [
        "User-Agent: *",
        "Allow: /",
        "Disallow: /admin # the portal",
        "",
        "User-agent: BadBot",
        "Disallow: /",
        "",
        "Sitemap: https://example.com/sitemap.xml",
      ].join("\n"),
    );
    expect(rules).toEqual({
      allow: ["/"],
      disallow: ["/admin"],
      sitemaps: ["https://example.com/sitemap.xml"],
    });
  });

  it("reads max-age", () => {
    expect(maxAge("max-age=63072000; includeSubDomains")).toBe(63_072_000);
    expect(maxAge("public, max-age=31536000, immutable")).toBe(31_536_000);
    expect(maxAge("no-store")).toBeNull();
    expect(maxAge(null)).toBeNull();
  });
});

describe("judging a deployed Content Security Policy", () => {
  const input = { supabaseUrl: "https://project.supabase.co", siteUrl: "https://example.com" };

  it("accepts the policies this site sends", () => {
    expect(policyProblems(contentSecurityPolicy(input))).toEqual([]);
    expect(
      policyProblems(contentSecurityPolicy({ ...input, uploads: true }), { admin: true }),
    ).toEqual([]);
    expect(
      policyProblems(contentSecurityPolicy({ ...input, siteUrl: "http://localhost:3100" }), {
        secure: false,
      }),
    ).toEqual([]);
  });

  it("reports a missing policy, a development build and a plain-http site", () => {
    expect(policyProblems(null)).toEqual(["no Content-Security-Policy header"]);
    expect(policyProblems(contentSecurityPolicy({ ...input, development: true }))).toEqual([
      "script-src allows 'unsafe-eval' (a development build?)",
    ]);
    expect(
      policyProblems(contentSecurityPolicy({ ...input, siteUrl: "http://example.com" })),
    ).toEqual(["upgrade-insecure-requests is missing"]);
  });

  it("reports a policy that has been widened", () => {
    const sent = contentSecurityPolicy(input);
    expect(policyProblems(sent.replace("connect-src 'self'", "connect-src 'self' https:"))).toEqual(
      expect.arrayContaining([expect.stringContaining("connect-src allows any host")]),
    );
    expect(
      policyProblems(sent.replace("img-src 'self'", "img-src 'self' https://*.example.net")),
    ).toEqual([expect.stringContaining("img-src allows any host")]);
    expect(
      policyProblems(sent.replace("frame-ancestors 'none'", "frame-ancestors 'self'")),
    ).toEqual([expect.stringContaining("frame-ancestors")]);
    expect(policyProblems(sent, { admin: true })).toEqual([
      expect.stringContaining("signed-upload endpoint"),
    ]);
    expect(policyProblems(contentSecurityPolicy({ ...input, uploads: true }))).toEqual([
      expect.stringContaining("connect-src reaches beyond this site"),
    ]);
  });
});
