/**
 * Where this build is served from: the address behind canonical links, the
 * sitemap, social cards and the Content Security Policy. Kept free of imports
 * so next.config.ts can load it, and it reads only NEXT_PUBLIC_ values, so the
 * server and the browser always agree.
 *
 * - A preview deployment is always its own address. Its links and cards then
 *   point at the preview, whatever NEXT_PUBLIC_SITE_URL was set to.
 * - Otherwise NEXT_PUBLIC_SITE_URL, when set.
 * - Otherwise, on Vercel, the project's production domain.
 * - Otherwise the local development server.
 *
 * The four Vercel values are provided by Vercel for Next.js projects
 * ("Automatically expose System Environment Variables", on by default). They
 * are host names without a scheme.
 */

type Environment = Readonly<Record<string, string | undefined>>;

const LOCAL_URL = "http://localhost:3000";

/**
 * Next.js replaces each `process.env.NEXT_PUBLIC_…` expression at build time,
 * so they are written out in full here, never looked up by name.
 */
function buildEnvironment(): Environment {
  return {
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    NEXT_PUBLIC_VERCEL_ENV: process.env.NEXT_PUBLIC_VERCEL_ENV,
    NEXT_PUBLIC_VERCEL_URL: process.env.NEXT_PUBLIC_VERCEL_URL,
    NEXT_PUBLIC_VERCEL_BRANCH_URL: process.env.NEXT_PUBLIC_VERCEL_BRANCH_URL,
    NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL:
      process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL,
  };
}

/** True on a Vercel preview deployment: a build of a branch or pull request, not the live site. */
export function isPreviewDeployment(env: Environment = buildEnvironment()): boolean {
  return env.NEXT_PUBLIC_VERCEL_ENV === "preview";
}

function originOf(value: string, name: string): string {
  let url: URL | null = null;
  try {
    url = new URL(value);
  } catch {
    // Reported below with the variable's name.
  }
  if (!url || (url.protocol !== "https:" && url.protocol !== "http:")) {
    throw new Error(`${name} must be a full address such as https://example.com`);
  }
  return url.origin;
}

function hostOrigin(host: string | undefined, name: string): string | null {
  const trimmed = host?.trim();
  return trimmed ? originOf(`https://${trimmed}`, name) : null;
}

/** The site's origin, without a trailing slash. Throws on a value that isn't an address. */
export function resolveSiteUrl(env: Environment = buildEnvironment()): string {
  if (isPreviewDeployment(env)) {
    const own =
      hostOrigin(env.NEXT_PUBLIC_VERCEL_BRANCH_URL, "NEXT_PUBLIC_VERCEL_BRANCH_URL") ??
      hostOrigin(env.NEXT_PUBLIC_VERCEL_URL, "NEXT_PUBLIC_VERCEL_URL");
    if (own) return own;
  }
  const configured = env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return originOf(configured, "NEXT_PUBLIC_SITE_URL");
  return (
    hostOrigin(
      env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL,
      "NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL",
    ) ?? LOCAL_URL
  );
}
