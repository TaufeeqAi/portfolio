import type { NextConfig } from "next";

/**
 * Images uploaded through the CMS are served from Supabase Storage's public
 * object endpoint; only that path on the configured project is allowed.
 * (The local stack runs on 127.0.0.1, which the optimizer refuses by default —
 * local development has no uploaded images to optimise.)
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

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    remotePatterns: storageImagePatterns(),
    formats: ["image/avif", "image/webp"],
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
