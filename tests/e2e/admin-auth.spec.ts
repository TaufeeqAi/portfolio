import { expect, test } from "./support/test";
import { createClient } from "@supabase/supabase-js";
import { enterPassword, signedInClient, signInAsAdmin, totpSecretFor } from "./support/admin";
import {
  E2E_ADMIN,
  E2E_DRAFT_SLUG,
  E2E_VISITOR,
  resolveLocalSupabase,
} from "./support/local-supabase";
import { totp } from "./support/totp";

const local = resolveLocalSupabase();
test.skip(!local, "Needs the local Supabase stack: run `pnpm db:start` first.");

test("signed-out requests to /admin get a real redirect, not a rendered page", async ({
  request,
}) => {
  const response = await request.get("/admin", { maxRedirects: 0 });
  expect(response.status()).toBe(307);
  const location = response.headers()["location"] ?? "";
  expect(new URL(location, "http://localhost").pathname).toBe("/admin/login");
  expect(response.headers()["cache-control"]).toBe("private, no-store");
  expect(response.headers()["x-robots-tag"]).toBe("noindex, nofollow");
});

test("the login page is reachable and never indexed", async ({ request }) => {
  const response = await request.get("/admin/login");
  expect(response.status()).toBe(200);
  expect(response.headers()["x-robots-tag"]).toBe("noindex, nofollow");
});

test("nobody can create an account (sign-up is off, email login is on)", async () => {
  const client = createClient(local!.url, local!.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await client.auth.signUp({
    email: "stranger@portfolio.test",
    password: "a-perfectly-long-password",
  });
  expect(error?.code).toBe("signup_disabled");
});

test("the password can be shown while typing and hidden again", async ({ page }) => {
  await page.goto("/admin/login");
  const password = page.getByLabel("Password", { exact: true });
  const toggle = page.getByRole("button", { name: "Show password" });

  await password.fill("visible-for-a-moment");
  await expect(password).toHaveAttribute("type", "password");
  await expect(toggle).toHaveAttribute("aria-pressed", "false");

  await toggle.click();
  await expect(password).toHaveAttribute("type", "text");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(password).toHaveValue("visible-for-a-moment");
  await expect(password).toHaveAttribute("spellcheck", "false");

  await toggle.click();
  await expect(password).toHaveAttribute("type", "password");
});

test("a wrong password gets one generic error", async ({ page }) => {
  await enterPassword(page, E2E_ADMIN.email, "definitely-not-the-password");
  await expect(page.getByText("That email and password combination didn't work.")).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/login$/);
});

test("a signed-in non-admin cannot reach the dashboard", async ({ page }) => {
  await enterPassword(page, E2E_VISITOR.email, E2E_VISITOR.password);
  await expect(page.getByText("doesn't have admin access")).toBeVisible();

  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login\?error=not-authorized$/);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toHaveCount(0);
});

// These share the owner account: completing the code step ends the account's
// other password-only sessions, so they run one after another.
test.describe("the owner's two-step sign-in", () => {
  test.describe.configure({ mode: "serial" });

  test("with two-step sign-in on, a password alone doesn't open the admin", async ({ page }) => {
    await enterPassword(page, E2E_ADMIN.email, E2E_ADMIN.password);
    await expect(page).toHaveURL(/\/admin\/two-factor$/);
    await expect(page.getByRole("heading", { name: "Two-step verification" })).toBeVisible();

    // Every admin URL sends a password-only session back to the code prompt.
    await page.goto("/admin/projects");
    await expect(page).toHaveURL(/\/admin\/two-factor$/);

    const current = totp(totpSecretFor(E2E_ADMIN.email));
    const wrong = String((Number(current) + 500_000) % 1_000_000).padStart(6, "0");
    await page.getByLabel("6-digit code").fill(wrong);
    await page.getByRole("button", { name: "Verify" }).click();
    await expect(page.getByText("That code didn't match.")).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/two-factor$/);
  });

  test("with two-step sign-in on, a password-only session can't read or change content", async () => {
    const passwordOnly = await signedInClient(E2E_ADMIN);
    const hidden = await passwordOnly.from("projects").select("id").eq("slug", E2E_DRAFT_SLUG);
    expect(hidden.data).toEqual([]);
    const update = await passwordOnly
      .from("projects")
      .update({ title: "Changed without a second factor" })
      .eq("slug", E2E_DRAFT_SLUG)
      .select("id");
    expect(update.data).toEqual([]);
    const insert = await passwordOnly
      .from("projects")
      .insert({ slug: "e2e-aal1-insert", title: "Should not exist" });
    expect(insert.error?.code).toBe("42501");

    const visitor = await signedInClient(E2E_VISITOR);
    const visitorUpdate = await visitor
      .from("site_settings")
      .update({ value_json: {} })
      .eq("key", "hero")
      .select("key");
    expect(visitorUpdate.data ?? []).toEqual([]);

    // The same account, verified with its authenticator, sees the draft.
    const verified = await signedInClient(E2E_ADMIN, { secondFactor: true });
    const visible = await verified.from("projects").select("id").eq("slug", E2E_DRAFT_SLUG);
    expect(visible.data).toHaveLength(1);
  });

  test("the owner signs in with a code, sees draft content, and signs out", async ({ page }) => {
    await signInAsAdmin(page);
    await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
    await expect(page.getByText(E2E_ADMIN.email)).toBeVisible();
    // Global setup adds a draft project: only an admin session can count it.
    await expect(page.getByRole("listitem").filter({ hasText: "Drafts" })).toContainText(/[1-9]/);

    // The session lives in cookies no script on the page can read.
    const session = (await page.context().cookies()).filter((cookie) => /^sb-/.test(cookie.name));
    expect(session.length).toBeGreaterThan(0);
    for (const cookie of session) {
      expect(cookie.httpOnly, cookie.name).toBe(true);
      expect(cookie.sameSite, cookie.name).toBe("Lax");
    }
    expect(await page.evaluate(() => document.cookie)).not.toMatch(/sb-/);

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/admin\/login$/);
    // Signing out removes them.
    expect((await page.context().cookies()).filter((cookie) => /^sb-/.test(cookie.name))).toEqual(
      [],
    );
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login$/);
  });
});
