import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

/**
 * Answers "is this a published project slug?" for proxy.ts, so an unknown or
 * draft slug gets a real 404 before any rendering, database query or cache
 * write happens for it.
 *
 * The list of published slugs is kept in memory for `ttlMs`. A slug that isn't
 * on the list is checked again against a fresh list when the list is at least
 * `missRefreshMs` old, so a project published from the admin is reachable
 * within seconds; unknown slugs can't force more than one load per interval.
 * When the list can't be loaded the gate fails open ("unavailable"): the page
 * renders and still calls notFound() itself.
 *
 * No `server-only` import here: proxy.ts runs outside the React server graph.
 */

export type SlugCheck = "published" | "unknown" | "unavailable";

type GateOptions = {
  load: () => Promise<string[]>;
  ttlMs: number;
  /** A miss reloads the list when it is at least this old. */
  missRefreshMs: number;
  /** After a failed load, wait this long before trying again. */
  retryAfterMs: number;
  now?: () => number;
};

export function createSlugGate({
  load,
  ttlMs,
  missRefreshMs,
  retryAfterMs,
  now = Date.now,
}: GateOptions) {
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

  const mayRetry = () => now() - failedAt >= retryAfterMs;

  return {
    async check(slug: string): Promise<SlugCheck> {
      const stale = slugs === null || now() - loadedAt >= ttlMs;
      if (stale && mayRetry()) await refresh();
      if (slugs === null) return "unavailable";
      if (slugs.has(slug)) return "published";
      // Not on the list: it may have been published since the list was loaded.
      if (now() - loadedAt >= missRefreshMs && mayRetry()) {
        await refresh();
        if (slugs.has(slug)) return "published";
      }
      return "unknown";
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
  missRefreshMs: 5_000,
  retryAfterMs: 15_000,
});
