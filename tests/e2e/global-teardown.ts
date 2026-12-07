import { createClient } from "@supabase/supabase-js";
import type { Database } from "../../lib/supabase/database.types";
import { E2E_DRAFT_SLUG, resolveLocalSupabase } from "./support/local-supabase";

/** Removes the draft project fixture. The test accounts stay for the next run. */
export default async function globalTeardown(): Promise<void> {
  const local = resolveLocalSupabase();
  if (!local) return;
  const supabase = createClient<Database>(local.url, local.secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await supabase.from("projects").delete().eq("slug", E2E_DRAFT_SLUG);
  if (error) console.warn(`[e2e] removing the draft fixture failed: ${error.message}`);
}
