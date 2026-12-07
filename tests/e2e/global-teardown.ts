import { createClient } from "@supabase/supabase-js";
import type { Database } from "../../lib/supabase/database.types";
import { E2E_DRAFT_SLUG, resolveLocalSupabase } from "./support/local-supabase";

/**
 * Removes the draft project fixture and anything an interrupted CMS run left
 * behind (all named "E2E …" or "e2e-…"). The test accounts stay for the next run.
 */
export default async function globalTeardown(): Promise<void> {
  const local = resolveLocalSupabase();
  if (!local) return;
  const supabase = createClient<Database>(local.url, local.secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const results = await Promise.all([
    supabase.from("projects").delete().eq("slug", E2E_DRAFT_SLUG),
    supabase.from("projects").delete().like("slug", "e2e-cms-project-%"),
    supabase.from("education").delete().like("qualification", "E2E Qualification %"),
    supabase.from("skill_categories").delete().like("name", "E2E Group %"),
    supabase.from("experience").delete().like("role_title", "E2E Role %"),
  ]);
  for (const { error } of results) {
    if (error) console.warn(`[e2e] cleanup failed: ${error.message}`);
  }

  const bucket = supabase.storage.from("project-media");
  const { data: files } = await bucket.list("", { search: "cover-e2e-cover-", limit: 1000 });
  const leftovers = (files ?? []).map((file) => file.name);
  if (leftovers.length > 0) await bucket.remove(leftovers);
}
