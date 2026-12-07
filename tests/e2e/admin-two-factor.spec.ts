import { expect, test } from "@playwright/test";
import { enterPassword, signedInClient, signInAsAdmin, totpSecretFor } from "./support/admin";
import { E2E_2FA_ADMIN, E2E_DRAFT_SLUG, resolveLocalSupabase } from "./support/local-supabase";
import { totp } from "./support/totp";

/**
 * Two-step sign-in is the owner's choice, made in Settings. This file has an
 * admin of its own: turning the authenticator off and on again would break the
 * code step for any other spec using the same account.
 */
const local = resolveLocalSupabase();
test.skip(!local, "Needs the local Supabase stack: run `pnpm db:start` first.");
test.describe.configure({ mode: "serial", timeout: 90_000 });

test("two-step sign-in can be turned off and on again in Settings", async ({ page }) => {
  const toast = (text: string) =>
    page.getByText(text, { exact: true }).filter({ visible: true }).last();
  const section = page.getByRole("region", { name: "Two-step sign-in" });

  await signInAsAdmin(page, E2E_2FA_ADMIN);
  await page.goto("/admin/settings");
  await expect(section.getByText("on", { exact: true })).toBeVisible();

  // Turning it off takes the current code, not just the open session.
  await section.getByRole("button", { name: "Turn off…" }).click();
  const dialog = page.getByRole("dialog", { name: "Turn off two-step sign-in?" });
  const current = totp(totpSecretFor(E2E_2FA_ADMIN.email));
  const wrong = String((Number(current) + 500_000) % 1_000_000).padStart(6, "0");
  await dialog.getByLabel("6-digit code").fill(wrong);
  await dialog.getByRole("button", { name: "Turn off", exact: true }).click();
  await expect(dialog.getByText("That code didn't match.")).toBeVisible();
  await dialog.getByLabel("6-digit code").fill(totp(totpSecretFor(E2E_2FA_ADMIN.email)));
  await dialog.getByRole("button", { name: "Turn off", exact: true }).click();
  await expect(
    toast("Two-step sign-in is off. Your password alone now opens the admin."),
  ).toBeVisible();
  await expect(section.getByText("off", { exact: true })).toBeVisible();

  // Off: the password alone opens the admin, drafts included, so the database
  // treats the password session as an admin session too.
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);
  await enterPassword(page, E2E_2FA_ADMIN.email, E2E_2FA_ADMIN.password);
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("listitem").filter({ hasText: "Drafts" })).toContainText(/[1-9]/);

  // Turning it on: add the account to an app (here: read the key), confirm a code.
  await page.goto("/admin/settings");
  await section.getByRole("button", { name: "Turn on two-step sign-in" }).click();
  const key = (await section.getByTestId("totp-secret").textContent())?.replace(/\s+/g, "") ?? "";
  expect(key).toMatch(/^[A-Z2-7]{16,}$/);
  await section.getByLabel("6-digit code").fill(totp(key));
  await section.getByRole("button", { name: "Verify and turn on" }).click();
  await expect(
    toast(
      "Two-step sign-in is on. Other devices signed in with only the password were signed out.",
    ),
  ).toBeVisible();
  await expect(section.getByText("on", { exact: true })).toBeVisible();
  await expect(section.getByRole("button", { name: "Turn off…" })).toBeVisible();

  // On again: the password is only the first step, and the new app's code is the second.
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);
  await enterPassword(page, E2E_2FA_ADMIN.email, E2E_2FA_ADMIN.password);
  await expect(page).toHaveURL(/\/admin\/two-factor$/);
  await page.getByLabel("6-digit code").fill(totp(key));
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page).toHaveURL(/\/admin$/);
});

test("a password alone can't switch two-step sign-in off or add an authenticator", async () => {
  // Supabase Auth refuses both without the code step (aal2); the database
  // keeps drafts from the password-only session meanwhile.
  const passwordOnly = await signedInClient(E2E_2FA_ADMIN);
  const { data, error } = await passwordOnly.auth.mfa.listFactors();
  expect(error).toBeNull();
  const authenticator = data?.totp[0];
  expect(authenticator).toBeDefined();

  const removal = await passwordOnly.auth.mfa.unenroll({ factorId: authenticator!.id });
  expect(removal.error?.code).toBe("insufficient_aal");
  const addition = await passwordOnly.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: "Someone else's app",
  });
  expect(addition.error?.code).toBe("insufficient_aal");

  const drafts = await passwordOnly.from("projects").select("id").eq("slug", E2E_DRAFT_SLUG);
  expect(drafts.data).toEqual([]);
});
