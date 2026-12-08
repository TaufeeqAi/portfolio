import { createClient } from "@supabase/supabase-js";
import pg from "pg";
import type { Database } from "../../lib/supabase/database.types";
import {
  E2E_ADMINS,
  E2E_DRAFT_SLUG,
  E2E_VISITOR,
  resolveLocalSupabase,
  type E2EAccount,
} from "./support/local-supabase";
import { totp } from "./support/totp";

/**
 * Provisions the local test accounts (an admin per spec file, one signed-in
 * non-admin) and a draft project that public pages must never show.
 * Idempotent: existing accounts get their password reset and their admin row fixed.
 *
 * Each admin starts every run with two-step sign-in on: a fresh TOTP factor, so
 * admin access needs a session verified with its code (aal2). The secrets reach
 * the test workers through E2E_TOTP_SECRETS (workers inherit this process's
 * environment).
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
  for (const account of [...E2E_ADMINS, E2E_VISITOR]) {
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

  const granted = await supabase.from("admin_users").upsert(
    E2E_ADMINS.map((account) => ({ user_id: ids[account.email]! })),
    { onConflict: "user_id", ignoreDuplicates: true },
  );
  if (granted.error) throw new Error(`[e2e] granting admin failed: ${granted.error.message}`);

  const visitorId = ids[E2E_VISITOR.email]!;
  const revoked = await supabase.from("admin_users").delete().eq("user_id", visitorId);
  if (revoked.error) throw new Error(`[e2e] revoking visitor failed: ${revoked.error.message}`);

  for (const userId of Object.values(ids)) {
    const { data, error } = await supabase.auth.admin.mfa.listFactors({ userId });
    if (error) throw new Error(`[e2e] listing factors failed: ${error.message}`);
    for (const factor of data.factors) {
      const removed = await supabase.auth.admin.mfa.deleteFactor({ id: factor.id, userId });
      if (removed.error) {
        throw new Error(`[e2e] removing a factor failed: ${removed.error.message}`);
      }
    }
  }
  const secrets: Record<string, string> = {};
  for (const account of E2E_ADMINS) {
    secrets[account.email] = await enrollAuthenticator(local.url, local.publishableKey, account);
  }
  process.env.E2E_TOTP_SECRETS = JSON.stringify(secrets);

  const draft = await supabase
    .from("projects")
    .upsert(
      { slug: E2E_DRAFT_SLUG, title: "E2E draft project", status: "draft" },
      { onConflict: "slug" },
    );
  if (draft.error) {
    throw new Error(`[e2e] creating the draft fixture failed: ${draft.error.message}`);
  }

  await clearContactRateLimits(local.dbUrl);
}

/**
 * Every run starts with an empty rate-limit window. The specs send each message
 * from an address of their own, but the site-wide limit (20 an hour) counts
 * them all, so a few runs in an hour would otherwise trip it. The events live in
 * the private schema, out of the API's reach, hence the direct connection.
 */
async function clearContactRateLimits(dbUrl: string | null): Promise<void> {
  if (!dbUrl) {
    console.warn("[e2e] No local database URL: contact rate limits were not cleared.");
    return;
  }
  const client = new pg.Client({ connectionString: dbUrl });
  await client.connect();
  try {
    await client.query("delete from private.contact_rate_events");
  } finally {
    await client.end();
  }
}

/** Enrolls and verifies a TOTP factor for an e2e admin, as turning two-step sign-in on does. */
async function enrollAuthenticator(
  url: string,
  publishableKey: string,
  account: E2EAccount,
): Promise<string> {
  const owner = createClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const signIn = await owner.auth.signInWithPassword(account);
  if (signIn.error)
    throw new Error(`[e2e] ${account.email} sign-in failed: ${signIn.error.message}`);
  const enrolled = await owner.auth.mfa.enroll({ factorType: "totp", friendlyName: "e2e" });
  if (enrolled.error) throw new Error(`[e2e] TOTP enrolment failed: ${enrolled.error.message}`);
  const verified = await owner.auth.mfa.challengeAndVerify({
    factorId: enrolled.data.id,
    code: totp(enrolled.data.totp.secret),
  });
  if (verified.error) throw new Error(`[e2e] TOTP verification failed: ${verified.error.message}`);
  await owner.auth.signOut();
  return enrolled.data.totp.secret;
}
