import type { NextConfig } from "next";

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
