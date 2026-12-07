import { createClient } from "@supabase/supabase-js";
import type { Database } from "../../lib/supabase/database.types";
import {
  E2E_ADMIN,
  E2E_DRAFT_SLUG,
  E2E_VISITOR,
  resolveLocalSupabase,
} from "./support/local-supabase";

/**
 * Provisions the two local test accounts (one admin, one signed-in non-admin) and
 * a draft project that public pages must never show.
 * Idempotent: existing accounts get their password reset and their admin row fixed.
 */
export default async function globalSetup(): Promise<void> {
  const local = resolveLocalSupabase();
  if (!local) {
    console.warn("[e2e] Local Supabase stack not running: admin specs will be skipped.");
    return;
  }

  const supabase = createClient<Database>(local.url, local.secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: listed, error: listError } = await supabase.auth.admin.listUsers({
    perPage: 1000,
  });
  if (listError) throw new Error(`[e2e] listUsers failed: ${listError.message}`);

  const ids: Record<string, string> = {};
  for (const account of [E2E_ADMIN, E2E_VISITOR]) {
    const existing = listed.users.find((user) => user.email === account.email);
    if (existing) {
      const { error } = await supabase.auth.admin.updateUserById(existing.id, {
        password: account.password,
        email_confirm: true,
      });
      if (error) throw new Error(`[e2e] updating ${account.email} failed: ${error.message}`);
      ids[account.email] = existing.id;
    } else {
      const { data, error } = await supabase.auth.admin.createUser({
        email: account.email,
        password: account.password,
        email_confirm: true,
      });
      if (error || !data.user) {
        throw new Error(`[e2e] creating ${account.email} failed: ${error?.message}`);
      }
      ids[account.email] = data.user.id;
    }
  }

  const adminId = ids[E2E_ADMIN.email]!;
  const visitorId = ids[E2E_VISITOR.email]!;

  const granted = await supabase
    .from("admin_users")
    .upsert({ user_id: adminId }, { onConflict: "user_id", ignoreDuplicates: true });
  if (granted.error) throw new Error(`[e2e] granting admin failed: ${granted.error.message}`);

  const revoked = await supabase.from("admin_users").delete().eq("user_id", visitorId);
  if (revoked.error) throw new Error(`[e2e] revoking visitor failed: ${revoked.error.message}`);

  const draft = await supabase
    .from("projects")
    .upsert(
      { slug: E2E_DRAFT_SLUG, title: "E2E draft project", status: "draft" },
      { onConflict: "slug" },
    );
  if (draft.error)
    throw new Error(`[e2e] creating the draft fixture failed: ${draft.error.message}`);
}
