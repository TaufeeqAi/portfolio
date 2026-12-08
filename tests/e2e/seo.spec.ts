import type { APIRequestContext } from "@playwright/test";
import { resolveLocalSupabase } from "./support/local-supabase";
import { expect, test } from "./support/test";

/**
 * What a crawler or a link preview is given, read from the HTML as served
 * (no JavaScript): one title and description per page, canonical addresses,
 * social cards that load, and which pages ask not to be indexed
 * (docs/seo.md).
 */
test.skip(!resolveLocalSupabase(), "Needs the local Supabase stack: run `pnpm db:start` first.");
test.skip(({ isMobile }) => isMobile, "The served HTML doesn't depend on the screen.");

const ORIGIN = "http://localhost:3100";
const FLAGSHIPS = ["agent-compute-fabric", "emma", "koyalai", "iris", "pdf-rag"];
const INDEXABLE = [
  "/",
  "/projects",
  "/about",
  "/resume",
  "/contact",
  "/privacy",
  ...FLAGSHIPS.map((slug) => `/projects/${slug}`),
];

type Head = {
  status: number;
  title: string;
  description: string;
  canonical: string;
  robots: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  ogUrl: string;
  twitterCard: string;
  h1Count: number;
  lang: string;
  jsonLd: unknown[];
};

const decode = (text: string) =>
  text
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'")
    .replaceAll("&quot;", '"')
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">");

async function head(request: APIRequestContext, path: string): Promise<Head> {
  const response = await request.get(path);
  const html = await response.text();
  const attribute = (pattern: RegExp) => decode(pattern.exec(html)?.[1] ?? "");
  const meta = (key: string, value: string) =>
    attribute(new RegExp(`<meta ${key}="${value}" content="([^"]*)"`));
  return {
    status: response.status(),
    title: attribute(/<title>([^<]*)<\/title>/),
    description: meta("name", "description"),
    canonical: attribute(/<link rel="canonical" href="([^"]*)"/),
    robots: meta("name", "robots"),
    ogTitle: meta("property", "og:title"),
    ogDescription: meta("property", "og:description"),
    ogImage: meta("property", "og:image"),
    ogUrl: meta("property", "og:url"),
    twitterCard: meta("name", "twitter:card"),
    h1Count: (html.match(/<h1[\s>]/g) ?? []).length,
    lang: attribute(/<html[^>]* lang="([^"]*)"/),
    jsonLd: [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(
      (match) => JSON.parse(match[1]!) as unknown,
    ),
  };
}

test("every indexable page has its own title, description, canonical address and social card", async ({
  request,
}) => {
  const heads = new Map<string, Head>();
  for (const path of INDEXABLE) heads.set(path, await head(request, path));

  for (const [path, page] of heads) {
    expect(page.status, path).toBe(200);
    expect(page.lang, path).toBe("en");
    expect(page.h1Count, `${path}: one h1`).toBe(1);
    expect(page.title.length, `${path}: title "${page.title}"`).toBeGreaterThan(8);
    expect(page.title.length, `${path}: title "${page.title}"`).toBeLessThanOrEqual(70);
    expect(page.description.length, `${path}: description`).toBeGreaterThanOrEqual(50);
    expect(page.description.length, `${path}: description`).toBeLessThanOrEqual(200);
    expect(page.canonical, path).toBe(`${ORIGIN}${path === "/" ? "" : path}`);
    expect(page.ogUrl, path).toBe(page.canonical);
    expect(page.robots, `${path} is indexable`).not.toContain("noindex");
    expect(page.ogTitle, path).toBe(page.title);
    expect(page.ogDescription, path).toBe(page.description);
    expect(page.twitterCard, path).toBe("summary_large_image");
    expect(page.ogImage, path).toMatch(/^http:\/\/localhost:3100\/.*opengraph-image/);
  }

  const titles = [...heads.values()].map((page) => page.title);
  const descriptions = [...heads.values()].map((page) => page.description);
  expect(new Set(titles).size, "titles are unique").toBe(titles.length);
  expect(new Set(descriptions).size, "descriptions are unique").toBe(descriptions.length);
});

test("the social cards are real images: the site's, and one per case study", async ({
  request,
}) => {
  const cards = new Set<string>();
  for (const path of ["/", "/projects", ...FLAGSHIPS.map((slug) => `/projects/${slug}`)]) {
    cards.add((await head(request, path)).ogImage);
  }
  // One shared card and one for each of the five case studies.
  expect(cards.size).toBe(1 + FLAGSHIPS.length);
  for (const card of cards) {
    const image = await request.get(card);
    expect(image.status(), card).toBe(200);
    expect(image.headers()["content-type"], card).toBe("image/png");
    const bytes = await image.body();
    expect(bytes.readUInt32BE(16), `${card}: width`).toBe(1200);
    expect(bytes.readUInt32BE(20), `${card}: height`).toBe(630);
  }
});

test("structured data names the person and each case study, and no employer", async ({
  request,
}) => {
  const home = await head(request, "/");
  const person = home.jsonLd.find(
    (item): item is Record<string, unknown> =>
      typeof item === "object" && item !== null && "@type" in item && item["@type"] === "Person",
  );
  expect(person).toBeTruthy();
  expect(person!.name).toBe("Taufeeq Ahmad");
  expect(person).not.toHaveProperty("worksFor");
  expect(person).not.toHaveProperty("jobTitle");

  // A case study describes itself and its place in the site, and nothing more.
  const [caseStudy] = (await head(request, "/projects/emma")).jsonLd as [
    { "@graph": Record<string, unknown>[] },
  ];
  const [work, breadcrumb] = caseStudy["@graph"];
  expect(work).toMatchObject({
    "@type": "CreativeWork",
    name: "EMMA",
    url: `${ORIGIN}/projects/emma`,
    author: { "@type": "Person", name: "Taufeeq Ahmad" },
  });
  expect(Object.keys(work!).sort()).toEqual(
    ["@id", "@type", "author", "description", "keywords", "name", "url"].sort(),
  );
  expect(breadcrumb).toMatchObject({ "@type": "BreadcrumbList" });
});

test("robots.txt and the sitemap agree with what the pages say", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /admin");
  expect(robots).toContain(`Sitemap: ${ORIGIN}/sitemap.xml`);

  const sitemap = await (await request.get("/sitemap.xml")).text();
  const listed = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]!);
  expect(listed.map((url) => new URL(url).pathname).sort()).toEqual([...INDEXABLE].sort());
  // Each listed address answers, and names itself as canonical.
  for (const url of listed) {
    const page = await head(request, new URL(url).pathname);
    expect(page.status, url).toBe(200);
    expect(new URL(page.canonical).pathname, url).toBe(new URL(url).pathname);
  }
});

test("pages that shouldn't be found by search say so", async ({ request }) => {
  // The universe stays out of search until it is switched on in Settings.
  const noindex = [
    "/universe",
    "/contact/sent",
    "/contact/not-sent",
    "/projects/does-not-exist",
    "/this-route-does-not-exist",
  ];
  for (const path of noindex) {
    expect((await head(request, path)).robots, path).toContain("noindex");
  }
  const login = await request.get("/admin/login");
  expect(login.headers()["x-robots-tag"]).toBe("noindex, nofollow");
  expect((await head(request, "/admin/login")).robots).toContain("noindex");
});
