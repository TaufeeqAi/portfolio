/**
 * Checks a deployed site from the outside, as a visitor, a crawler and a link
 * preview meet it: HTTPS, the security headers, each page's metadata and
 * canonical address, robots.txt, the sitemap, the social card, not-found
 * answers, the admin gate, the contact route's refusals, and the JavaScript the
 * pages load (no secret, no source map).
 *
 *   pnpm check:live https://example.com
 *   pnpm check:live https://my-branch.vercel.app --preview
 *
 * With no address it uses LIVE_SITE_URL. `--preview` expects a preview
 * deployment instead: hidden from search engines and without the contact form.
 *
 * Read-only. It sends GET requests, and three POSTs the contact route must
 * refuse before anything is stored. Signing in, editing and sending a real
 * message stay on the hand-run checklist in docs/deployment.md. Exits non-zero
 * when a check fails; notes are things to know that are not failures.
 */
import path from "node:path";
import { scanText } from "./lib/bundle-scan.mts";
import {
  jsonLdTypes,
  maxAge,
  optimizedImageUrls,
  parseHead,
  parseRobots,
  pdfLinks,
  policyProblems,
  scriptUrls,
  sitemapLocations,
  type PageHead,
} from "./lib/live-checks.mts";

const STATIC_PAGES = ["/", "/projects", "/about", "/resume", "/contact", "/privacy"];
const TIMEOUT_MS = 30_000;
const ONE_YEAR = 31_536_000;

const args = process.argv.slice(2);
const expectPreview = args.includes("--preview");
const address = args.find((arg) => !arg.startsWith("--")) ?? process.env.LIVE_SITE_URL;
if (!address) {
  console.error("Usage: pnpm check:live https://example.com [--preview]");
  process.exit(2);
}
let site: URL;
try {
  site = new URL(address);
} catch {
  console.error(`"${address}" is not a full address such as https://example.com`);
  process.exit(2);
}
const origin = site.origin;
const local = site.hostname === "localhost" || site.hostname === "127.0.0.1";
const secure = site.protocol === "https:";

// Real secret values, when this machine has them, are looked for as well as secret shapes.
try {
  process.loadEnvFile(path.join(import.meta.dirname, "..", ".env.local"));
} catch {
  // No .env.local (CI): the shape checks still run.
}
const secrets = [process.env.SUPABASE_SECRET_KEY, process.env.SUPABASE_DB_URL].filter(
  (value): value is string => Boolean(value),
);

type Result = { level: "ok" | "FAIL" | "note"; name: string; detail: string };
const results: Result[] = [];
const check = (name: string, ok: boolean, detail = "") =>
  results.push({ level: ok ? "ok" : "FAIL", name, detail });
const note = (name: string, detail = "") => results.push({ level: "note", name, detail });

type Fetched = { status: number; headers: Headers; body: string; bytes: number };
const cache = new Map<string, Promise<Fetched>>();

async function request(url: string, init: RequestInit = {}): Promise<Fetched> {
  const response = await fetch(url, {
    redirect: "manual",
    ...init,
    headers: { "user-agent": "portfolio-live-check", ...init.headers },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const buffer = Buffer.from(await response.arrayBuffer());
  return {
    status: response.status,
    headers: response.headers,
    body: buffer.toString("latin1"),
    bytes: buffer.byteLength,
  };
}

/** GET, once per address. Bodies are kept as latin1 so binary files survive; pages are decoded below. */
function get(reference: string): Promise<Fetched> {
  const url = new URL(reference, origin).href;
  let pending = cache.get(url);
  if (!pending) {
    pending = request(url);
    cache.set(url, pending);
  }
  return pending;
}

const text = (fetched: Fetched) => Buffer.from(fetched.body, "latin1").toString("utf8");
const sameAddress = (a: string | null | undefined, b: string) => {
  try {
    return Boolean(a) && new URL(a!).href === new URL(b, origin).href;
  } catch {
    return false;
  }
};
const hidden = (head: PageHead | null, headers: Headers) =>
  Boolean(head?.robots?.includes("noindex")) ||
  (headers.get("x-robots-tag") ?? "").toLowerCase().includes("noindex");

async function inBatches<T, R>(
  items: T[],
  size: number,
  work: (item: T) => Promise<R>,
): Promise<R[]> {
  const out: R[] = [];
  for (let start = 0; start < items.length; start += size) {
    out.push(...(await Promise.all(items.slice(start, start + size).map(work))));
  }
  return out;
}

// ---------------------------------------------------------------------------
// 1. Transport
// ---------------------------------------------------------------------------
const home = await get("/").catch((error: unknown) => {
  console.error(`${origin} can't be reached: ${error instanceof Error ? error.message : error}`);
  process.exit(1);
});
if (home.status === 401 && /vercel/i.test(home.headers.get("server") ?? "")) {
  console.error(
    `${origin} is behind Vercel's sign-in (Deployment Protection), so it can't be checked from a script.\n` +
      "Open it in a browser while signed in to Vercel, or check the production address instead.",
  );
  process.exit(2);
}

if (local) note("local address", "HTTPS and redirect checks are skipped");
else {
  check("served over HTTPS", secure, origin);
  try {
    const plain = await request(`http://${site.host}/`);
    const target = plain.headers.get("location") ?? "";
    check(
      "plain http redirects to https",
      plain.status >= 301 && plain.status <= 308 && target.startsWith("https://"),
      `${plain.status} → ${target || "no Location"}`,
    );
  } catch (error) {
    check("plain http redirects to https", false, error instanceof Error ? error.message : "");
  }
}

// ---------------------------------------------------------------------------
// 2. Response headers
// ---------------------------------------------------------------------------
function checkHeaders(label: string, headers: Headers, admin: boolean) {
  const problems = policyProblems(headers.get("content-security-policy"), {
    admin,
    secure: secure && !local,
  });
  check(`${label}: Content Security Policy`, problems.length === 0, problems.join("; "));
  const expected: [string, (value: string) => boolean][] = [
    ["x-content-type-options", (value) => value === "nosniff"],
    ["x-frame-options", (value) => value === "DENY"],
    ["referrer-policy", (value) => value === "strict-origin-when-cross-origin"],
    ["cross-origin-opener-policy", (value) => value === "same-origin"],
    [
      "permissions-policy",
      (value) => value.includes("camera=()") && value.includes("geolocation=()"),
    ],
    ["strict-transport-security", (value) => (maxAge(value) ?? 0) >= ONE_YEAR],
  ];
  const wrong = expected
    .filter(([name, accept]) => !accept(headers.get(name) ?? ""))
    .map(([name]) => `${name}: ${headers.get(name) ?? "missing"}`);
  check(`${label}: security headers`, wrong.length === 0, wrong.join("; "));
  check(
    `${label}: no X-Powered-By`,
    !headers.has("x-powered-by"),
    headers.get("x-powered-by") ?? "",
  );
}
checkHeaders("home", home.headers, false);

// ---------------------------------------------------------------------------
// 3. robots.txt and the sitemap
// ---------------------------------------------------------------------------
const robots = await get("/robots.txt");
const rules = parseRobots(text(robots));
check("robots.txt answers", robots.status === 200, `${robots.status}`);
if (expectPreview) {
  check(
    "preview: every response says noindex",
    hidden(null, home.headers),
    `x-robots-tag: ${home.headers.get("x-robots-tag") ?? "missing"}`,
  );
} else {
  check(
    "robots.txt lets crawlers in, except the admin area",
    rules.allow.includes("/") && rules.disallow.includes("/admin") && !rules.disallow.includes("/"),
    `allow ${rules.allow.join(" ") || "-"}; disallow ${rules.disallow.join(" ") || "-"}`,
  );
}
check(
  "robots.txt names this site's sitemap",
  rules.sitemaps.length === 1 && sameAddress(rules.sitemaps[0], "/sitemap.xml"),
  rules.sitemaps.join(" ") || "no Sitemap line",
);

const sitemap = await get("/sitemap.xml");
const locations = sitemapLocations(text(sitemap));
const foreign = locations.filter((location) => !location.startsWith(`${origin}/`));
check("sitemap.xml answers", sitemap.status === 200 && locations.length > 0, `${sitemap.status}`);
check(
  "every sitemap address is on this site",
  foreign.length === 0,
  foreign.slice(0, 3).join(" ") || `${locations.length} addresses`,
);
const listed = new Set(locations.map((location) => new URL(location).pathname));
const unlisted = STATIC_PAGES.filter((page) => !listed.has(page));
check("the sitemap lists every public page", unlisted.length === 0, unlisted.join(" "));
const caseStudies = [...listed].filter((pathname) => /^\/projects\/[^/]+$/.test(pathname));
if (caseStudies.length === 0) {
  note("no case study is published", "publish them in the admin area before announcing the site");
}

// ---------------------------------------------------------------------------
// 4. Pages: status, metadata, canonical address, social card
// ---------------------------------------------------------------------------
const pages = [...new Set([...STATIC_PAGES, ...listed])];
const html = new Map<string, string>();
const cards = new Set<string>();

await inBatches(pages, 4, async (page) => {
  const fetched = await get(page);
  if (fetched.status !== 200) return check(`${page}`, false, `answered ${fetched.status}`);
  const body = text(fetched);
  html.set(page, body);
  const head = parseHead(body);
  const problems: string[] = [];
  if (head.lang !== "en") problems.push(`lang is ${head.lang ?? "missing"}`);
  if (!head.title) problems.push("no title");
  if (!head.description) problems.push("no description");
  if (!sameAddress(head.canonical, page))
    problems.push(`canonical is ${head.canonical ?? "missing"}`);
  if (!sameAddress(head.social["og:url"], page)) problems.push("og:url differs from the page");
  for (const name of ["og:title", "og:description", "og:image", "twitter:card", "twitter:image"]) {
    if (!head.social[name]) problems.push(`no ${name}`);
  }
  const card = head.social["og:image"];
  if (card && !card.startsWith(`${origin}/`))
    problems.push(`og:image is on another address (${card})`);
  else if (card) cards.add(card);
  if (head.jsonLd.includes(null)) problems.push("a JSON-LD block does not parse");
  if (caseStudies.includes(page)) {
    const types = jsonLdTypes(head.jsonLd);
    for (const type of ["CreativeWork", "BreadcrumbList"]) {
      if (!types.includes(type)) problems.push(`no ${type} in the structured data`);
    }
  }
  if (expectPreview !== hidden(head, fetched.headers)) {
    problems.push(expectPreview ? "indexable, on a preview" : "marked noindex");
  }
  check(`${page}`, problems.length === 0, problems.join("; ") || (head.title ?? ""));
});

await inBatches([...cards], 2, async (card) => {
  const image = await get(card);
  const type = image.headers.get("content-type") ?? "";
  check(
    `social card ${new URL(card).pathname}`,
    image.status === 200 && type.startsWith("image/") && image.bytes > 2_000,
    `${image.status} ${type} ${image.bytes} bytes`,
  );
});

// ---------------------------------------------------------------------------
// 5. Media: uploaded images through the optimizer, the résumé file
// ---------------------------------------------------------------------------
const images = [...new Set([...html].flatMap(([, body]) => optimizedImageUrls(body, origin)))];
if (images.length === 0) note("no uploaded image on the published pages", "nothing to fetch");
else {
  // One size of each picture is enough to show the optimizer can reach Storage.
  const bySource = new Map<string, string>();
  for (const image of images) bySource.set(new URL(image).searchParams.get("url") ?? image, image);
  const sample = [...bySource.values()].slice(0, 8);
  const broken = (
    await inBatches(sample, 3, async (image) => {
      const fetched = await get(image);
      const type = fetched.headers.get("content-type") ?? "";
      return fetched.status === 200 && type.startsWith("image/")
        ? null
        : `${fetched.status} ${image}`;
    })
  ).filter((problem) => problem !== null);
  check(
    "uploaded images load through the optimizer",
    broken.length === 0,
    broken[0] ?? `${sample.length} of ${bySource.size} pictures fetched`,
  );
}

const resumeFiles = pdfLinks(html.get("/resume") ?? "", origin);
if (resumeFiles.length === 0)
  note("no résumé PDF is linked from /resume", "upload it in Admin → Profile");
for (const file of resumeFiles) {
  const fetched = await get(file);
  check(
    "the résumé PDF downloads",
    fetched.status === 200 && fetched.body.startsWith("%PDF-"),
    `${fetched.status} ${fetched.headers.get("content-type") ?? ""}`,
  );
}

// ---------------------------------------------------------------------------
// 6. Not found, and the admin gate
// ---------------------------------------------------------------------------
for (const missing of ["/no-such-page-live-check", "/projects/no-such-case-study-live-check"]) {
  const fetched = await get(missing);
  check(`${missing} answers 404`, fetched.status === 404, `${fetched.status}`);
}

const gate = await get("/admin");
const gateTarget = gate.headers.get("location") ?? "";
check(
  "/admin sends a signed-out visitor to the sign-in page",
  gate.status >= 302 &&
    gate.status <= 308 &&
    new URL(gateTarget, origin).pathname === "/admin/login",
  `${gate.status} → ${gateTarget || "no Location"}`,
);
const login = await get("/admin/login");
check("/admin/login answers", login.status === 200, `${login.status}`);
check(
  "/admin/login is hidden from search engines and never cached",
  hidden(parseHead(text(login)), login.headers) &&
    (login.headers.get("cache-control") ?? "").includes("no-store"),
  `x-robots-tag: ${login.headers.get("x-robots-tag") ?? "missing"}; cache-control: ${login.headers.get("cache-control") ?? "missing"}`,
);
checkHeaders("/admin/login", login.headers, true);

// ---------------------------------------------------------------------------
// 7. The contact form and its route (nothing here is ever stored)
// ---------------------------------------------------------------------------
const formOn = /<form\b[^>]*action="\/api\/contact"/.test(html.get("/contact") ?? "");
if (expectPreview)
  check("preview: the contact form is off", !formOn, formOn ? "the form is shown" : "");
else if (formOn) check("the contact form is shown", true);
else
  note(
    "the contact form is off",
    "visitors see the direct links; set SUPABASE_SECRET_KEY for Production",
  );

const post = (headers: Record<string, string>, body: string) =>
  request(`${origin}/api/contact`, { method: "POST", headers, body });
const refusals: [string, number, Promise<Fetched>][] = [
  ["a GET", 405, get("/api/contact")],
  ["a post from another site", 403, post({ "content-type": "application/json" }, "{}")],
  ["an empty message", 422, post({ "content-type": "application/json", origin }, "{}")],
  ["a body that is not a form", 415, post({ "content-type": "text/plain", origin }, "hello")],
];
for (const [what, expected, pending] of refusals) {
  const fetched = await pending;
  check(`the contact route refuses ${what}`, fetched.status === expected, `${fetched.status}`);
}

// ---------------------------------------------------------------------------
// 8. Public JavaScript: no secret, no source map, cached for good
// ---------------------------------------------------------------------------
const scripts = [...new Set([...html].flatMap(([, body]) => scriptUrls(body, origin)))].filter(
  (url) => url.startsWith(`${origin}/`),
);
const leaks: string[] = [];
for (const [page, body] of html) {
  for (const problem of scanText(body, secrets)) leaks.push(`${page}: ${problem}`);
}
await inBatches(scripts, 6, async (script) => {
  const fetched = await get(script);
  const name = new URL(script).pathname;
  if (fetched.status !== 200) return leaks.push(`${name}: answered ${fetched.status}`);
  for (const problem of scanText(fetched.body, secrets)) leaks.push(`${name}: ${problem}`);
});
check(
  "no secret in the pages or the scripts they load",
  leaks.length === 0,
  leaks.slice(0, 5).join("; ") || `${html.size} pages and ${scripts.length} scripts read`,
);
note(
  "scripts loaded later (the 3D scenes) are not fetched here",
  "`pnpm build && pnpm check:bundle` reads every file of a build",
);

const mapped = (
  await inBatches(scripts.slice(0, 6), 6, async (script) =>
    (await get(`${script}.map`)).status === 200 ? new URL(script).pathname : null,
  )
).filter((name) => name !== null);
check("no source map is published", mapped.length === 0, mapped.join(" "));

const firstScript = scripts[0];
if (firstScript) {
  const cacheControl = (await get(firstScript)).headers.get("cache-control") ?? "";
  check(
    "static files are cached for a year and marked immutable",
    (maxAge(cacheControl) ?? 0) >= ONE_YEAR && cacheControl.includes("immutable"),
    cacheControl || "no Cache-Control",
  );
}

// ---------------------------------------------------------------------------
const width = Math.max(...results.map(({ name }) => name.length));
for (const { level, name, detail } of results) {
  console.log(`${level.padEnd(4)}  ${name.padEnd(width)}  ${detail}`.trimEnd());
}
const failed = results.filter(({ level }) => level === "FAIL").length;
const passed = results.filter(({ level }) => level === "ok").length;
const notes = results.length - failed - passed;
console.log(
  `\n${origin}${expectPreview ? " (preview)" : ""}: ${passed} passed, ${failed} failed, ${notes} note(s).`,
);
// Not process.exit(): when the output is piped, that can end the process before it is written.
process.exitCode = failed === 0 ? 0 : 1;
