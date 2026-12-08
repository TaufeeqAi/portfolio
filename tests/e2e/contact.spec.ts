import type { APIResponse, Page } from "@playwright/test";
import { expect, test } from "./support/test";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../../lib/supabase/database.types";
import { E2E_MAIL_DOMAIN, resolveLocalSupabase } from "./support/local-supabase";

/**
 * The contact form from the visitor's side: a message that is confirmed only
 * once it is stored, mistakes listed and linked, failures that keep the text,
 * the rate limit, the no-JavaScript path, and an endpoint that refuses what a
 * browser form never sends. Every message is from @e2e.portfolio.test and is
 * removed by the global teardown; each test sends from an address of its own.
 */
const local = resolveLocalSupabase();
test.skip(!local, "Needs the local Supabase stack: run `pnpm db:start` first.");

const RUN = Date.now().toString(36);

const service = () =>
  createClient<Database>(local!.url, local!.secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

/** A /64 of its own, so no two tests share a rate-limit count. */
function freshAddress(): string {
  const group = () => Math.floor(Math.random() * 0xffff).toString(16);
  return `2001:db8:${group()}:${group()}::1`;
}

function testEmail(label: string): string {
  return `${label}-${RUN}-${Math.random().toString(36).slice(2, 8)}@${E2E_MAIL_DOMAIN}`;
}

async function messagesFrom(email: string) {
  const { data, error } = await service()
    .from("contact_messages")
    .select("name, email, reason, message, status")
    .eq("email", email);
  if (error) throw new Error(error.message);
  return data;
}

/** The form takes over validation once its script has run (it sets novalidate). */
async function formReady(page: Page) {
  await expect(page.locator("main form")).toHaveAttribute("novalidate", "");
}

const field = (page: Page, label: string) => page.getByLabel(label, { exact: true });

async function fillForm(
  page: Page,
  values: { name: string; email: string; message: string; reason?: string },
) {
  await field(page, "Name").fill(values.name);
  await field(page, "Email").fill(values.email);
  if (values.reason) await page.getByLabel("Reason").selectOption({ label: values.reason });
  await field(page, "Message").fill(values.message);
}

const send = (page: Page) => page.getByRole("button", { name: "Send message" }).click();
const failureBanner = (page: Page) =>
  page.getByRole("alert").filter({ hasText: "Your message wasn't sent" });

test("a visitor sends a message and sees it confirmed only once it is stored", async ({ page }) => {
  const email = testEmail("visitor");
  const message = `Hello from the e2e run ${RUN}.\nAre you open to a conversation?`;
  await page.setExtraHTTPHeaders({ "x-forwarded-for": freshAddress() });
  await page.goto("/contact");
  await formReady(page);
  await fillForm(page, { name: "E2E Visitor", email, reason: "Job opportunity", message });
  await send(page);

  const sent = page.getByRole("heading", { name: "Message sent" });
  await expect(sent).toBeVisible();
  await expect(sent).toBeFocused();
  await expect(page.getByText(email)).toBeVisible();
  expect(await messagesFrom(email)).toEqual([
    { name: "E2E Visitor", email, reason: "job", message, status: "unread" },
  ]);

  await page.getByRole("button", { name: "Send another message" }).click();
  await expect(field(page, "Name")).toBeFocused();
  await expect(field(page, "Name")).toHaveValue("");
});

test("mistakes are listed, linked to their fields, and nothing is sent", async ({ page }) => {
  const posts: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/api/contact")) posts.push(request.method());
  });
  await page.goto("/contact");
  await formReady(page);
  await send(page);

  const summary = page.getByRole("alert").filter({ hasText: "to fix" });
  await expect(summary).toBeFocused();
  await expect(summary).toContainText("3 things to fix");
  for (const label of ["Name", "Email", "Message"]) {
    await expect(field(page, label)).toHaveAttribute("aria-invalid", "true");
  }
  await expect(page.getByLabel("Reason")).not.toHaveAttribute("aria-invalid", "true");

  await summary.getByRole("link", { name: "Enter your email address." }).click();
  await expect(field(page, "Email")).toBeFocused();
  await field(page, "Email").fill("ada@");
  // Typing clears that field's error; the next submit checks again.
  await expect(field(page, "Email")).not.toHaveAttribute("aria-invalid", "true");
  await field(page, "Name").fill("Ada");
  await field(page, "Message").fill("Hello");
  await send(page);
  await expect(summary).toContainText("One thing to fix");
  await expect(field(page, "Email")).toHaveAttribute("aria-invalid", "true");
  await expect(
    page.locator("main form").getByText("Enter an email address like name@example.com.").last(),
  ).toBeVisible();

  expect(posts).toEqual([]);
});

test("a failed send says so, keeps the text, and never claims delivery", async ({ page }) => {
  const message = "This one will not arrive.";
  await page.route("**/api/contact", (route) =>
    route.fulfill({ status: 503, json: { ok: false, error: "unavailable" } }),
  );
  await page.goto("/contact");
  await formReady(page);
  await fillForm(page, { name: "E2E Visitor", email: testEmail("failed"), message });
  await send(page);

  const banner = failureBanner(page);
  await expect(banner).toBeFocused();
  await expect(banner).toContainText("The inbox can't be reached right now.");
  await expect(banner).toContainText("What you wrote is still below.");
  await expect(field(page, "Message")).toHaveValue(message);
  await expect(page.getByRole("heading", { name: "Message sent" })).toHaveCount(0);

  await page.unroute("**/api/contact");
  await page.route("**/api/contact", (route) => route.abort("internetdisconnected"));
  await send(page);
  await expect(banner).toContainText("The connection failed");
  await expect(field(page, "Message")).toHaveValue(message);
});

test("after three messages in an hour the form pauses for that sender", async ({
  page,
  request,
  baseURL,
  isMobile,
}) => {
  test.skip(isMobile, "Server behaviour: one viewport is enough.");
  const address = freshAddress();
  const email = testEmail("limit");
  for (let n = 1; n <= 3; n += 1) {
    const response = await request.post("/api/contact", {
      headers: { origin: baseURL!, "x-forwarded-for": address },
      data: { name: "E2E Limit", email, message: `Message ${n}`, website: "" },
    });
    expect(response.status(), `message ${n}`).toBe(201);
  }

  await page.setExtraHTTPHeaders({ "x-forwarded-for": address });
  await page.goto("/contact");
  await formReady(page);
  await fillForm(page, { name: "E2E Limit", email, message: "Message 4" });
  await send(page);
  await expect(failureBanner(page)).toContainText("the form is paused for you for about an hour");
  expect(await messagesFrom(email)).toHaveLength(3);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the form is a plain post that lands on a page saying it arrived", async ({ page }) => {
    const email = testEmail("nojs");
    await page.setExtraHTTPHeaders({ "x-forwarded-for": freshAddress() });
    await page.goto("/contact");
    await fillForm(page, {
      name: "E2E No Script",
      email,
      reason: "Research discussion",
      message: "Sent without JavaScript.",
    });
    await send(page);

    await expect(page).toHaveURL(/\/contact\/sent$/);
    await expect(page.getByRole("heading", { level: 1, name: "Message sent" })).toBeVisible();
    expect(await messagesFrom(email)).toEqual([
      {
        name: "E2E No Script",
        email,
        reason: "research",
        message: "Sent without JavaScript.",
        status: "unread",
      },
    ]);
  });
});

test("the endpoint refuses what the form never sends, and stores none of it", async ({
  page,
  request,
  baseURL,
  isMobile,
}) => {
  test.skip(isMobile, "Server behaviour: one viewport is enough.");
  const origin = baseURL!;
  const email = testEmail("probe");
  const message = { name: "E2E Probe", email, message: "Probe", website: "" };
  const post = (options: Parameters<typeof request.post>[1] = {}) =>
    request.post("/api/contact", {
      maxRedirects: 0,
      ...options,
      headers: { "x-forwarded-for": freshAddress(), ...options.headers },
    });

  // Another site's page, or no browser at all (no Origin).
  expect((await post({ headers: { origin: "https://evil.test" }, data: message })).status()).toBe(
    403,
  );
  expect((await post({ data: message })).status()).toBe(403);

  // Formats a browser form never uses for this, and bodies no message needs.
  const asText = await post({
    headers: { origin, "content-type": "text/plain" },
    data: JSON.stringify(message),
  });
  expect(asText.status()).toBe(415);
  expect((await post({ headers: { origin }, multipart: { name: "x" } })).status()).toBe(415);
  const huge = await post({
    headers: { origin, "content-type": "application/json" },
    data: JSON.stringify({ ...message, message: "x".repeat(70_000) }),
  });
  expect(huge.status()).toBe(413);
  const broken = await post({
    headers: { origin, "content-type": "application/json" },
    data: "{not json",
  });
  expect(broken.status()).toBe(400);

  // The spam trap, and fields that fail validation.
  const trapped = await post({ headers: { origin }, data: { ...message, website: "spam.test" } });
  expect(trapped.status()).toBe(400);
  expect(await trapped.json()).toEqual({ ok: false, error: "rejected" });
  const invalid = await post({
    headers: { origin },
    data: { ...message, email: "x", message: "" },
  });
  expect(invalid.status()).toBe(422);
  expect(invalid.headers()["cache-control"]).toBe("no-store");
  expect((await invalid.json()).fieldErrors).toEqual({
    email: "Enter an email address like name@example.com.",
    message: "Write a message.",
  });

  // A plain form post that fails lands on a page that says nothing was sent.
  const plain = await post({
    headers: { origin, "content-type": "application/x-www-form-urlencoded" },
    data: "name=E2E&email=x&message=",
  });
  expect(plain.status()).toBe(303);
  expect(plain.headers()["location"]).toBe("/contact/not-sent");
  await page.goto("/contact/not-sent");
  await expect(
    page.getByRole("heading", { level: 1, name: "Your message wasn't sent" }),
  ).toBeVisible();

  expect((await request.get("/api/contact")).status()).toBe(405);
  expect(await messagesFrom(email)).toEqual([]);
});

test("anonymous visitors can't read, change or write the inbox through the API", async ({
  request,
  isMobile,
}) => {
  test.skip(isMobile, "Server behaviour: one viewport is enough.");
  const rest = `${local!.url}/rest/v1`;
  const headers = { apikey: local!.publishableKey, "content-type": "application/json" };
  const refused = async (response: APIResponse) => {
    expect([401, 403]).toContain(response.status());
    expect(((await response.json()) as { code?: string }).code).toBe("42501");
  };

  await refused(await request.get(`${rest}/contact_messages?select=*`, { headers }));
  await refused(
    await request.post(`${rest}/contact_messages`, {
      headers,
      data: { name: "X", email: `x@${E2E_MAIL_DOMAIN}`, message: "x" },
    }),
  );
  await refused(
    await request.patch(`${rest}/contact_messages?status=eq.unread`, {
      headers,
      data: { status: "read" },
    }),
  );
  await refused(await request.delete(`${rest}/contact_messages?status=eq.unread`, { headers }));
  await refused(
    await request.post(`${rest}/rpc/submit_contact_message`, {
      headers,
      data: {
        p_name: "X",
        p_email: `x@${E2E_MAIL_DOMAIN}`,
        p_message: "x",
        p_sender: "a".repeat(43),
      },
    }),
  );
});

test("the privacy notice says what the form keeps, and for how long", async ({ page }) => {
  await page.goto("/privacy");
  const form = page.getByRole("region", { name: "The contact form" });
  await expect(form).toContainText(
    "your name, your email address, the reason for getting in touch if you choose one, and your message",
  );
  await expect(form).toContainText("deleted automatically 12 months after it arrives");
  await expect(page.getByRole("region", { name: "Keeping out spam" })).toContainText(
    "deleted after a day",
  );
});
