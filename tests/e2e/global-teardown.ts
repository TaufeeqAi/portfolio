import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../lib/supabase/database.types";
import { E2E_DRAFT_SLUG, E2E_MAIL_DOMAIN, resolveLocalSupabase } from "./support/local-supabase";

/**
 * Removes the draft project fixture and anything an interrupted CMS run left
 * behind (all named "E2E …" or "e2e-…"), and the contact messages the specs
 * sent (all from @e2e.portfolio.test). The test accounts stay for the next run.
 * Site settings the CMS spec changes are put back by that spec's own afterAll,
 * because only that run knows the values it replaced.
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
    supabase.from("social_links").delete().like("label", "E2E Link %"),
    supabase.from("contact_messages").delete().like("email", `%@${E2E_MAIL_DOMAIN}`),
    // The CMS spec uploads a résumé only when none is set, so one left on the
    // profile replaced nothing and the profile goes back to having none.
    supabase
      .from("profile")
      .update({ resume_path: null })
      .like("resume_path", "resume-e2e-resume-%"),
  ]);
  for (const { error } of results) {
    if (error) console.warn(`[e2e] cleanup failed: ${error.message}`);
  }

  await removeFiles(supabase, "project-media", "cover-e2e-cover-");
  await removeFiles(supabase, "site-assets", "resume-e2e-resume-");
}

/** Uploads sit at the bucket root, named after the test file they came from. */
async function removeFiles(
  supabase: SupabaseClient<Database>,
  bucket: "project-media" | "site-assets",
  prefix: string,
): Promise<void> {
  const storage = supabase.storage.from(bucket);
  const { data: files } = await storage.list("", { search: prefix, limit: 1000 });
  const leftovers = (files ?? [])
    .map((file) => file.name)
    .filter((name) => name.startsWith(prefix));
  if (leftovers.length === 0) return;
  const { error } = await storage.remove(leftovers);
  if (error) console.warn(`[e2e] cleanup of ${bucket} failed: ${error.message}`);
}
