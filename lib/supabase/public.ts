import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { getSupabasePublicEnv } from "./env";

/**
 * Every caller is a `"use cache"` function, and that function is the only cache:
 * it carries the `cacheLife` and the `cacheTag` that `revalidateTag()` clears.
 *
 * Without `no-store`, prerendering would also keep each REST response in Next's
 * persistent fetch cache (`.next/cache/fetch-cache`, which Vercel restores between
 * builds). Those entries carry no tags and survive a new build, so a fresh build
 * or a revalidated function would be handed data up to 15 minutes old — an
 * unpublished project would still appear. Inside a cache scope, `no-store` only
 * skips that inner cache; it doesn't make the page dynamic.
 */
const uncachedFetch: typeof fetch = (input, init) => fetch(input, { ...init, cache: "no-store" });

/**
 * Cookie-free client for public content (published projects, profile, skills).
 * It never carries a session, so it always reads as `anon` and can be used inside
 * cached functions.
 */
export function createSupabasePublicClient() {
  const { url, publishableKey } = getSupabasePublicEnv();
  return createClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: uncachedFetch },
  });
}
