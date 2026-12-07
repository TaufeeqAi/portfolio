import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

/**
 * Answers "is this a published project slug?" for proxy.ts, so an unknown or
 * draft slug gets a real 404 before any rendering, database query or cache
 * write happens for it.
 *
 * The list of published slugs is kept in memory for `ttlMs`. A newly published
 * project can therefore 404 for up to that long on an instance that already
 * holds the list. When the list can't be loaded the gate fails open
 * ("unavailable"): the page renders and still calls notFound() itself.
 *
 * No `server-only` import here: proxy.ts runs outside the React server graph.
 */

export type SlugCheck = "published" | "unknown" | "unavailable";

type GateOptions = {
  load: () => Promise<string[]>;
  ttlMs: number;
  /** After a failed load, wait this long before trying again. */
  retryAfterMs: number;
  now?: () => number;
};

export function createSlugGate({ load, ttlMs, retryAfterMs, now = Date.now }: GateOptions) {
  let slugs: ReadonlySet<string> | null = null;
  let loadedAt = 0;
  let failedAt = Number.NEGATIVE_INFINITY;
  let pending: Promise<void> | null = null;

  function refresh(): Promise<void> {
    pending ??= load()
      .then(
        (list) => {
          slugs = new Set(list);
          loadedAt = now();
        },
        () => {
          // Keep the previous list, if any; it is better than nothing.
          failedAt = now();
        },
      )
      .finally(() => {
        pending = null;
      });
    return pending;
  }

  return {
    async check(slug: string): Promise<SlugCheck> {
      const time = now();
      const stale = slugs === null || time - loadedAt >= ttlMs;
      if (stale && time - failedAt >= retryAfterMs) await refresh();
      if (slugs === null) return "unavailable";
      return slugs.has(slug) ? "published" : "unknown";
    },
  };
}

async function loadPublishedSlugs(): Promise<string[]> {
  const { url, publishableKey } = getSupabasePublicEnv();
  const supabase = createClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await supabase
    .from("projects")
    .select("slug")
    .eq("status", "published")
    .abortSignal(AbortSignal.timeout(2500));
  if (error) throw new Error(error.message);
  return data.map((row) => row.slug);
}

export const publishedSlugGate = createSlugGate({
  load: loadPublishedSlugs,
  ttlMs: 60_000,
  retryAfterMs: 15_000,
});
