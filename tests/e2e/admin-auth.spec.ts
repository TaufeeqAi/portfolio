import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { E2E_ADMIN, E2E_VISITOR, resolveLocalSupabase } from "./support/local-supabase";

const local = resolveLocalSupabase();
test.skip(!local, "Needs the local Supabase stack: run `pnpm db:start` first.");

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(email);
  // exact: the "Show password" toggle would otherwise match too.
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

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
  await signIn(page, E2E_ADMIN.email, "definitely-not-the-password");
  await expect(page.getByText("That email and password combination didn't work.")).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/login$/);
});

test("a signed-in non-admin cannot reach the dashboard", async ({ page }) => {
  await signIn(page, E2E_VISITOR.email, E2E_VISITOR.password);
  await expect(page.getByText("doesn't have admin access")).toBeVisible();

  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login\?error=not-authorized$/);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toHaveCount(0);
});

test("the owner signs in, sees draft content, and signs out", async ({ page }) => {
  await signIn(page, E2E_ADMIN.email, E2E_ADMIN.password);
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  await expect(page.getByText(E2E_ADMIN.email)).toBeVisible();
  // Global setup adds a draft project: only an admin session can count it.
  await expect(page.getByRole("listitem").filter({ hasText: "Drafts" })).toContainText(/[1-9]/);

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login$/);
});
