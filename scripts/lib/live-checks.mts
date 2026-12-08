/**
 * What `pnpm check:live` reads out of a deployed page: its head, the scripts
 * and images it loads, robots.txt, the sitemap and the Content Security Policy.
 * The pages are this site's own React output, so tags are matched with patterns
 * instead of a full HTML parser. No network here: these are tested as functions.
 */

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#x27;": "'",
  "&#39;": "'",
};

export function decodeEntities(text: string): string {
  return text.replace(/&(?:amp|lt|gt|quot|#x27|#39);/g, (entity) => ENTITIES[entity] ?? entity);
}

/** The attributes of one opening tag, names lower-cased, values decoded. */
export function attributes(tag: string): Record<string, string> {
  const found: Record<string, string> = {};
  for (const match of tag.matchAll(/([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    found[match[1]!.toLowerCase()] = decodeEntities(match[2] ?? match[3] ?? "");
  }
  return found;
}

function tags(html: string, name: string): Record<string, string>[] {
  const pattern = new RegExp(`<${name}\\b[^>]*>`, "gi");
  return (html.match(pattern) ?? []).map(attributes);
}

export type PageHead = {
  lang: string | null;
  title: string | null;
  description: string | null;
  canonical: string | null;
  /** The robots meta tag's content, lower-cased; null when the page has none. */
  robots: string | null;
  /** Open Graph and Twitter card values by name, e.g. "og:image", "twitter:card". */
  social: Record<string, string>;
  /** Every JSON-LD block that parses; a block that doesn't is `null`. */
  jsonLd: unknown[];
};

export function parseHead(html: string): PageHead {
  const metas = tags(html, "meta");
  const named = (name: string) => metas.find((meta) => meta.name === name)?.content ?? null;
  const social: Record<string, string> = {};
  for (const meta of metas) {
    const key = meta.property ?? meta.name;
    if (key && /^(og|twitter):/.test(key) && meta.content !== undefined)
      social[key] ??= meta.content;
  }
  const title = /<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1];
  const jsonLd = [
    ...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi),
  ].map((match) => {
    try {
      return JSON.parse(match[1]!) as unknown;
    } catch {
      return null;
    }
  });
  return {
    lang: tags(html, "html")[0]?.lang ?? null,
    title: title === undefined ? null : decodeEntities(title).trim(),
    description: named("description"),
    canonical: tags(html, "link").find((link) => link.rel === "canonical")?.href ?? null,
    robots: named("robots")?.toLowerCase() ?? null,
    social,
    jsonLd,
  };
}

/** The `@type` of every JSON-LD node on the page, `@graph` members included. */
export function jsonLdTypes(blocks: readonly unknown[]): string[] {
  const types: string[] = [];
  const visit = (node: unknown) => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!node || typeof node !== "object") return;
    const record = node as Record<string, unknown>;
    if (typeof record["@type"] === "string") types.push(record["@type"]);
    visit(record["@graph"]);
  };
  blocks.forEach(visit);
  return types;
}

function absolute(reference: string, base: string): string | null {
  try {
    return new URL(reference, base).href;
  } catch {
    return null;
  }
}

/** Scripts a page loads straight away: its script tags and its script preloads. */
export function scriptUrls(html: string, base: string): string[] {
  const sources = [
    ...tags(html, "script").map((script) => script.src),
    ...tags(html, "link")
      .filter(
        (link) => link.rel === "modulepreload" || (link.rel === "preload" && link.as === "script"),
      )
      .map((link) => link.href),
  ];
  const urls = sources.flatMap((source) => (source ? [absolute(source, base)] : []));
  return [...new Set(urls.filter((url): url is string => url !== null))];
}

/** Images a page asks the image optimizer for, from `src` and `srcset`. */
export function optimizedImageUrls(html: string, base: string): string[] {
  const candidates = tags(html, "img").flatMap((image) => [
    image.src,
    ...(image.srcset ?? "").split(",").map((entry) => entry.trim().split(/\s+/)[0]),
  ]);
  const urls = candidates
    .filter((candidate): candidate is string => Boolean(candidate?.includes("/_next/image?")))
    .map((candidate) => absolute(candidate, base));
  return [...new Set(urls.filter((url): url is string => url !== null))];
}

/** Links to PDF files on a page. */
export function pdfLinks(html: string, base: string): string[] {
  const urls = tags(html, "a")
    .map((anchor) => anchor.href)
    .filter((href): href is string => Boolean(href && /\.pdf(?:[?#]|$)/i.test(href)))
    .map((href) => absolute(href, base));
  return [...new Set(urls.filter((url): url is string => url !== null))];
}

export function sitemapLocations(xml: string): string[] {
  return [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((match) =>
    decodeEntities(match[1]!),
  );
}

export type RobotsRules = { allow: string[]; disallow: string[]; sitemaps: string[] };

/** The rules that apply to every crawler (`User-agent: *`), and the sitemap lines. */
export function parseRobots(text: string): RobotsRules {
  const rules: RobotsRules = { allow: [], disallow: [], sitemaps: [] };
  let agents: string[] = [];
  let inRules = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    const separator = line.indexOf(":");
    if (separator < 0) continue;
    const field = line.slice(0, separator).trim().toLowerCase();
    const value = line.slice(separator + 1).trim();
    if (field === "sitemap") rules.sitemaps.push(value);
    else if (field === "user-agent") {
      // A user-agent line after rules starts a new group.
      if (inRules) agents = [];
      inRules = false;
      agents.push(value);
    } else if (field === "allow" || field === "disallow") {
      inRules = true;
      if (agents.includes("*") && value) rules[field].push(value);
    }
  }
  return rules;
}

/** A Content Security Policy as directive → sources. A directive without sources maps to []. */
export function parsePolicy(policy: string): Map<string, string[]> {
  const directives = new Map<string, string[]>();
  for (const part of policy.split(";")) {
    const [name, ...sources] = part.trim().split(/\s+/);
    if (name) directives.set(name.toLowerCase(), sources);
  }
  return directives;
}

/**
 * What is wrong with a policy, as short statements; empty when it is the one
 * this site sends (lib/security/headers.ts). `admin` pages may also reach one
 * https upload endpoint; `secure` sites must upgrade stray http requests.
 */
export function policyProblems(
  policy: string | null,
  { admin = false, secure = true }: { admin?: boolean; secure?: boolean } = {},
): string[] {
  if (!policy) return ["no Content-Security-Policy header"];
  const directives = parsePolicy(policy);
  const problems: string[] = [];
  const expectExactly = (name: string, expected: string) => {
    const actual = (directives.get(name) ?? []).join(" ");
    if (actual !== expected) problems.push(`${name} is "${actual}", expected "${expected}"`);
  };
  expectExactly("default-src", "'self'");
  expectExactly("frame-ancestors", "'none'");
  expectExactly("object-src", "'none'");
  expectExactly("frame-src", "'none'");
  expectExactly("base-uri", "'self'");
  expectExactly("form-action", "'self'");
  expectExactly("font-src", "'self'");

  if (directives.get("script-src")?.includes("'unsafe-eval'")) {
    problems.push("script-src allows 'unsafe-eval' (a development build?)");
  }
  for (const [name, sources] of directives) {
    const open = sources.filter(
      (source) => /^(\*|https?:|wss?:)$/.test(source) || source.includes("*"),
    );
    if (open.length > 0) problems.push(`${name} allows any host (${open.join(" ")})`);
  }

  const connect = directives.get("connect-src") ?? [];
  const beyondSelf = connect.filter((source) => source !== "'self'");
  if (!connect.includes("'self'")) problems.push("connect-src lacks 'self'");
  if (!admin && beyondSelf.length > 0) {
    problems.push(`connect-src reaches beyond this site (${beyondSelf.join(" ")})`);
  }
  if (admin) {
    const uploads = beyondSelf.filter((source) =>
      /^https?:\/\/[^/]+\/storage\/v1\/object\/upload\/sign\/$/.test(source),
    );
    if (uploads.length !== 1 || beyondSelf.length !== 1) {
      problems.push(
        "connect-src on admin pages should add the signed-upload endpoint and nothing else",
      );
    }
  }
  if (secure && !directives.has("upgrade-insecure-requests")) {
    problems.push("upgrade-insecure-requests is missing");
  }
  return problems;
}

/** Seconds of `max-age` in a Strict-Transport-Security or Cache-Control header; null when absent. */
export function maxAge(header: string | null): number | null {
  const match = /max-age=(\d+)/i.exec(header ?? "");
  return match ? Number(match[1]) : null;
}
