import { expect, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../../lib/supabase/database.types";
import { E2E_ADMIN, resolveLocalSupabase, type E2EAccount } from "./local-supabase";
import { totp } from "./totp";

/** An e2e admin's authenticator secret, enrolled by global-setup.ts. */
export function totpSecretFor(email: string): string {
  const secrets = JSON.parse(process.env.E2E_TOTP_SECRETS ?? "{}") as Record<string, string>;
  const secret = secrets[email];
  if (!secret) throw new Error(`Global setup didn't enroll an authenticator for ${email}.`);
  return secret;
}

/** The password step of the admin sign-in. */
export async function enterPassword(page: Page, email: string, password: string): Promise<void> {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(email);
  // exact: the "Show password" toggle would otherwise match too.
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

/** An admin's full sign-in with two-step sign-in on: password, then the current code. */
export async function signInAsAdmin(page: Page, account: E2EAccount = E2E_ADMIN): Promise<void> {
  await enterPassword(page, account.email, account.password);
  await expect(page).toHaveURL(/\/admin\/two-factor$/);
  await page.getByLabel("6-digit code").fill(totp(totpSecretFor(account.email)));
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

/**
 * An API client signed in with a password (aal1). With `secondFactor`, the
 * session is also verified with the authenticator (aal2), as the admin UI does.
 */
export async function signedInClient(
  account: E2EAccount,
  { secondFactor = false }: { secondFactor?: boolean } = {},
): Promise<SupabaseClient<Database>> {
  const local = resolveLocalSupabase();
  if (!local) throw new Error("The local Supabase stack isn't running.");
  const client = createClient<Database>(local.url, local.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await client.auth.signInWithPassword(account);
  if (error) throw new Error(`sign-in failed for ${account.email}: ${error.message}`);
  if (secondFactor) {
    const { data, error: listError } = await client.auth.mfa.listFactors();
    const factor = data?.totp[0];
    if (listError || !factor) throw new Error(`${account.email} has no verified authenticator.`);
    const verified = await client.auth.mfa.challengeAndVerify({
      factorId: factor.id,
      code: totp(totpSecretFor(account.email)),
    });
    if (verified.error) throw new Error(`second factor failed: ${verified.error.message}`);
  }
  return client;
}
