import { createClient } from "@supabase/supabase-js";
import type { Database } from "../../lib/supabase/database.types";
import { tabStops, tabTo } from "./support/keyboard";
import { E2E_MAIL_DOMAIN, resolveLocalSupabase } from "./support/local-supabase";
import { expect, test } from "./support/test";

/**
 * The visitor's core tasks with the keyboard alone: no click, no script-set
 * focus. Every control is reached with Tab and used with Enter, Space or
 * typing. The last test walks every tab stop on each public page and checks
 * that it draws a focus ring and that nothing sits on top of it. The admin's
 * keyboard-only task is in admin-cms.spec.ts; the hero and the universe have
 * keyboard tests of their own.
 */
const local = resolveLocalSupabase();
test.skip(!local, "Needs the local Supabase stack: run `pnpm db:start` first.");
test.skip(({ isMobile }) => isMobile, "Keyboard paths are checked on desktop.");

const PAGES = [
  "/",
  "/projects",
  "/projects/emma",
  "/about",
  "/resume",
  "/contact",
  "/privacy",
  "/universe",
  "/admin/login",
];

test("from the home page to a case study and on to the résumé", async ({ page }) => {
  await page.goto("/");
  await tabTo(page, page.getByRole("link", { name: "Explore selected work" }));
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#work$/);

  await tabTo(page, page.locator("#work").getByRole("link", { name: "EMMA", exact: true }));
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/projects\/emma$/);
  await expect(page.getByRole("heading", { level: 1, name: "EMMA" })).toBeVisible();

  await tabTo(page, page.getByRole("banner").getByRole("link", { name: "Résumé" }));
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/resume$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("the work directory: search, filter, and open a matching case study", async ({ page }) => {
  await page.goto("/projects");
  const status = page.getByRole("status");
  await expect(status).toHaveText("5 projects");

  await tabTo(page, page.getByLabel("Search"));
  await page.keyboard.type("mcp");
  await expect(status).toHaveText("2 of 5 projects");
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.press("Backspace");
  await expect(status).toHaveText("5 projects");

  const voice = page.getByRole("button", { name: "Voice" });
  await tabTo(page, voice);
  await page.keyboard.press("Space");
  await expect(voice).toHaveAttribute("aria-pressed", "true");
  await expect(status).toHaveText("2 of 5 projects");

  await tabTo(page, page.locator("main article").getByRole("link", { name: "KoyalAI" }).first());
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/projects\/koyalai$/);
  await expect(page.getByRole("heading", { level: 1, name: "KoyalAI" })).toBeVisible();
});

test("the contact form: written, sent and confirmed", async ({ page }) => {
  const run = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const email = `keyboard-${run}@${E2E_MAIL_DOMAIN}`;
  const group = () => Math.floor(Math.random() * 0xffff).toString(16);
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `2001:db8:${group()}:${group()}::1` });
  await page.goto("/contact");
  await expect(page.locator("main form")).toHaveAttribute("novalidate", "");

  await tabTo(page, page.getByLabel("Name", { exact: true }));
  await page.keyboard.type("E2E Keyboard");
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Email", { exact: true })).toBeFocused();
  await page.keyboard.type(email);
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Reason")).toBeFocused();
  await page.keyboard.type("Job");
  await expect(page.getByLabel("Reason")).toHaveValue("job");
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Message", { exact: true })).toBeFocused();
  await page.keyboard.type("Sent without touching the mouse.");

  await tabTo(page, page.getByRole("button", { name: "Send message" }));
  await page.keyboard.press("Enter");
  const sent = page.getByRole("heading", { name: "Message sent" });
  await expect(sent).toBeVisible();
  await expect(sent, "focus moves to the confirmation").toBeFocused();

  const db = createClient<Database>(local!.url, local!.secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data } = await db.from("contact_messages").select("name, reason").eq("email", email);
  expect(data).toEqual([{ name: "E2E Keyboard", reason: "job" }]);
});

test("an empty contact form sends focus to the list of mistakes", async ({ page }) => {
  await page.goto("/contact");
  await expect(page.locator("main form")).toHaveAttribute("novalidate", "");
  await tabTo(page, page.getByRole("button", { name: "Send message" }));
  await page.keyboard.press("Enter");

  // Focus moves to the summary; it links each mistake to its field.
  const summary = page.getByRole("alert").filter({ hasText: "to fix" });
  await expect(summary).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(summary.getByRole("link").first()).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Name", { exact: true })).toBeFocused();
});

for (const path of PAGES) {
  test(`${path}: every tab stop shows a focus ring that nothing covers`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeAttached();
    const stops = await tabStops(page);
    expect(stops.length, "the page has keyboard stops").toBeGreaterThan(2);
    expect(
      stops.filter((stop) => !stop.ring).map((stop) => stop.name),
      "stops without a visible focus ring",
    ).toEqual([]);
    expect(
      stops.filter((stop) => stop.covered).map((stop) => stop.name),
      "stops hidden behind something else",
    ).toEqual([]);
  });
}
