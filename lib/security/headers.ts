/**
 * Response headers sent with every route (wired up in next.config.ts), described
 * in docs/security-model.md. Kept free of imports so the config file can load it.
 */

type PolicyInput = {
  /** NEXT_PUBLIC_SUPABASE_URL: uploaded images are served from its storage endpoint. */
  supabaseUrl?: string;
  /** The site's own address (lib/site-url.ts): an https site also upgrades any stray http request. */
  siteUrl?: string;
  /** `next dev` only: React's development build needs eval for its error overlays. */
  development?: boolean;
  /** Admin pages only: the upload form sends the file straight to Storage. */
  uploads?: boolean;
};

/** Where a one-time upload token is redeemed (Storage's signed-upload endpoint). */
const SIGNED_UPLOAD_PATH = "/storage/v1/object/upload/sign/";

function originOf(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.origin : null;
  } catch {
    return null;
  }
}

/**
 * The Content Security Policy. Everything loads from this origin; the one other
 * source is the Supabase project, for images only. On public pages the browser
 * talks to nothing else (connect-src is this origin alone). Admin pages may also
 * reach Storage's signed-upload endpoint, where the upload form sends a file
 * with the one-time token the server issued. Nothing may frame the site, forms
 * post only to it, and plugins and <base> rewrites are off.
 *
 * Scripts and styles allow 'unsafe-inline': the public pages are prerendered, so
 * the inline scripts Next.js uses to hydrate them can't carry a per-request
 * nonce, and React writes style attributes. The policy therefore limits where
 * code can come from and where data can go, and escaping in React (no untrusted
 * HTML is ever rendered) is what prevents script injection.
 */
export function contentSecurityPolicy({
  supabaseUrl,
  siteUrl,
  development = false,
  uploads = false,
}: PolicyInput = {}): string {
  const storage = originOf(supabaseUrl);
  const directives: [string, string[]][] = [
    ["default-src", ["'self'"]],
    ["script-src", ["'self'", "'unsafe-inline'", ...(development ? ["'unsafe-eval'"] : [])]],
    ["style-src", ["'self'", "'unsafe-inline'"]],
    ["img-src", ["'self'", "data:", "blob:", ...(storage ? [storage] : [])]],
    ["font-src", ["'self'"]],
    ["connect-src", ["'self'", ...(uploads && storage ? [storage + SIGNED_UPLOAD_PATH] : [])]],
    ["media-src", ["'self'"]],
    ["worker-src", ["'self'", "blob:"]],
    ["manifest-src", ["'self'"]],
    ["frame-src", ["'none'"]],
    ["object-src", ["'none'"]],
    ["base-uri", ["'self'"]],
    ["form-action", ["'self'"]],
    ["frame-ancestors", ["'none'"]],
  ];
  const policy = directives.map(([name, sources]) => `${name} ${sources.join(" ")}`);
  if (originOf(siteUrl)?.startsWith("https://")) policy.push("upgrade-insecure-requests");
  return policy.join("; ");
}

/** Browser features the site never uses, switched off for it and anything it embeds. */
const PERMISSIONS_POLICY = [
  "accelerometer=()",
  "browsing-topics=()",
  "camera=()",
  "display-capture=()",
  "geolocation=()",
  "gyroscope=()",
  "magnetometer=()",
  "microphone=()",
  "payment=()",
  "usb=()",
].join(", ");

export function securityHeaders(input: PolicyInput = {}): { key: string; value: string }[] {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(input) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: PERMISSIONS_POLICY },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    // Browsers act on this over HTTPS only, so it is inert on localhost.
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  ];
}
