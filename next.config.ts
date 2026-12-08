import type { NextConfig } from "next";
import { securityHeaders } from "./lib/security/headers";
import { isPreviewDeployment, resolveSiteUrl } from "./lib/site-url";

/**
 * Images uploaded through the CMS are served from Supabase Storage's public
 * object endpoint; only that path on the configured project is allowed.
 */
function storageImagePatterns(): URL[] {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) return [];
  try {
    return [new URL("/storage/v1/object/public/**", supabaseUrl)];
  } catch {
    return [];
  }
}

/**
 * The optimizer refuses loopback addresses (an SSRF guard). Only when the whole
 * app points at the local Supabase stack (`pnpm dev:local`, end-to-end tests) is
 * 127.0.0.1 allowed, and remotePatterns still limits it to the storage path. A
 * build for the hosted project never sets this.
 */
function pointsAtLocalStack(): boolean {
  try {
    const { hostname } = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
    return hostname === "127.0.0.1" || hostname === "localhost";
  } catch {
    return false;
  }
}

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // Security headers on every response, the Content Security Policy among them
  // (lib/security/headers.ts, docs/security-model.md). When two entries set the
  // same header the later one wins, so admin pages get the policy that also
  // lets the upload form reach Storage. A preview deployment also tells search
  // engines to stay away, whatever address it is reached at.
  async headers() {
    const policy = {
      supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
      siteUrl: resolveSiteUrl(),
      development: process.env.NODE_ENV === "development",
    };
    const preview = isPreviewDeployment() ? [{ key: "X-Robots-Tag", value: "noindex" }] : [];
    return [
      { source: "/:path*", headers: [...securityHeaders(policy), ...preview] },
      { source: "/admin/:path*", headers: securityHeaders({ ...policy, uploads: true }) },
    ];
  },
  images: {
    remotePatterns: storageImagePatterns(),
    formats: ["image/avif", "image/webp"],
    dangerouslyAllowLocalIP: pointsAtLocalStack(),
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
