import type { Page } from "@playwright/test";
import { expect, test } from "./support/test";
import { E2E_DRAFT_SLUG, resolveLocalSupabase } from "./support/local-supabase";

/**
 * Acceptance checks for the public site with real seeded content, keyboard and
 * touch paths, and real 404s. Needs the local stack, which the app is built against.
 */
test.skip(!resolveLocalSupabase(), "Needs the local Supabase stack: run `pnpm db:start` first.");

const FLAGSHIPS = ["Agent Compute Fabric", "EMMA", "KoyalAI", "Iris", "Multi-Agentic PDF RAG"];

function cardTitles(page: Page) {
  return page.locator("main article").getByRole("heading");
}

test.describe("home", () => {
  test("states the role, links to the résumé, and lists the five flagships in HTML", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Building intelligent systems, agents, and real-time AI applications.",
    );
    await expect(page.getByRole("banner").getByRole("link", { name: "Résumé" })).toHaveAttribute(
      "href",
      "/resume",
    );
    await expect(page.locator("#work").getByRole("article")).toHaveCount(5);
    await expect(page.locator("#work article h3")).toHaveText(FLAGSHIPS);
    // All key information is HTML. Headless Chromium draws WebGL in software, which the
    // hero treats as no GPU, so it keeps the static constellation (hero-scene.spec.ts).
    await expect(page.locator("[data-scene]")).toHaveAttribute("data-tier", "static");
    await expect(page.locator("canvas")).toHaveCount(0);

    const person = JSON.parse(
      (await page.locator('script[type="application/ld+json"]').textContent()) ?? "{}",
    );
    expect(person).toMatchObject({ "@type": "Person", name: "Taufeeq Ahmad" });
    expect(person).not.toHaveProperty("worksFor");
  });

  test("the primary action jumps to the selected work", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Explore selected work" }).click();
    await expect(page).toHaveURL(/#work$/);
    await expect(page.getByRole("heading", { name: "Selected engineering work" })).toBeInViewport();
  });

  test("a visitor reaches a case study from a card", async ({ page }) => {
    await page.goto("/");
    await page.locator("#work").getByRole("link", { name: "EMMA", exact: true }).click();
    await expect(page).toHaveURL(/\/projects\/emma$/);
    await expect(page.getByRole("heading", { level: 1, name: "EMMA" })).toBeVisible();
  });
});

test.describe("work directory", () => {
  test("searches, filters by capability, and keeps the view in the URL", async ({ page }) => {
    await page.goto("/projects");
    const status = page.getByRole("status");
    await expect(status).toHaveText("5 projects");

    await page.getByLabel("Search").fill("mcp");
    await expect(status).toHaveText("2 of 5 projects");
    await expect(cardTitles(page)).toHaveText(["Agent Compute Fabric", "Iris"]);
    await expect(page).toHaveURL(/\/projects\?q=mcp$/);

    await page.getByLabel("Search").fill("");
    const voice = page.getByRole("button", { name: "Voice" });
    await voice.click();
    await expect(voice).toHaveAttribute("aria-pressed", "true");
    await expect(cardTitles(page)).toHaveText(["EMMA", "KoyalAI"]);
    await expect(page).toHaveURL(/capability=voice/);

    // A shared link restores the same view.
    await page.reload();
    await expect(page.getByRole("button", { name: "Voice" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(cardTitles(page)).toHaveText(["EMMA", "KoyalAI"]);

    // A match opens its case study, and Back returns to the filtered view.
    await page.locator("main article").getByRole("link", { name: "KoyalAI", exact: true }).click();
    await expect(page).toHaveURL(/\/projects\/koyalai$/);
    await expect(page.getByRole("heading", { level: 1, name: "KoyalAI" })).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/capability=voice/);
    await expect(cardTitles(page)).toHaveText(["EMMA", "KoyalAI"]);
  });

  test("shows an empty state that clears the filters", async ({ page }) => {
    await page.goto("/projects?q=quantum+blockchain");
    await expect(page.getByRole("status")).toHaveText("No projects match");
    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(page.getByRole("status")).toHaveText("5 projects");
    await expect(page).toHaveURL(/\/projects$/);
  });

  test("sorts A–Z", async ({ page }) => {
    await page.goto("/projects");
    await page.getByLabel("Sort").selectOption("az");
    await expect(cardTitles(page)).toHaveText([
      "Agent Compute Fabric",
      "EMMA",
      "Iris",
      "KoyalAI",
      "Multi-Agentic PDF RAG",
    ]);
  });
});

test.describe("case study", () => {
  test("has structured sections, honest evaluation, metadata, and next/previous links", async ({
    page,
    isMobile,
  }) => {
    await page.goto("/projects/emma");
    await expect(page).toHaveTitle("EMMA · Taufeeq Ahmad");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      /\/projects\/emma$/,
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      /\/projects\/emma\/opengraph-image/,
    );

    await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toContainText("Work");
    await expect(page.getByRole("complementary", { name: "Evidence" })).toContainText(
      "before any LLM call",
    );
    const sections = page.locator("main section h2");
    await expect(sections).toContainText([
      "Overview",
      "Problem and context",
      "Architecture",
      "Evaluation and evidence",
      "Limitations",
    ]);
    await expect(page.locator("#evaluation")).toContainText("Not formally evaluated yet.");

    if (isMobile) await page.locator("summary", { hasText: "On this page" }).click();
    await page
      .getByRole("navigation", { name: "On this page" })
      .getByRole("link", { name: "Evaluation" })
      .click();
    await expect(page).toHaveURL(/#evaluation$/);
    await expect(page.getByRole("heading", { name: "Evaluation and evidence" })).toBeInViewport();

    const more = page.getByRole("navigation", { name: "More case studies" });
    await expect(more.getByRole("link")).toHaveText([/Agent Compute Fabric/, /KoyalAI/]);
  });

  test.describe("with JavaScript off", () => {
    test.use({ javaScriptEnabled: false });

    test("the whole case study is in the page, not behind a placeholder", async ({ page }) => {
      await page.goto("/projects/emma");
      await expect(page.getByRole("heading", { level: 1, name: "EMMA" })).toBeVisible();
      const sections = page.locator("main section h2");
      await expect(sections).toContainText([
        "Overview",
        "Problem and context",
        "Architecture",
        "Evaluation and evidence",
        "Limitations",
      ]);
      await expect(sections.first()).toBeVisible();
      await expect(page.locator("#limitations")).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toBeVisible();
      // Nothing is parked in the page for a script to move into place.
      await expect(page.locator('main template, main [hidden][id^="S:"]')).toHaveCount(0);
    });
  });

  test("draws the documented architecture, lists its stages, and says what comes next", async ({
    page,
  }) => {
    await page.goto("/projects/agent-compute-fabric");
    const architecture = page.locator("#architecture");
    await expect(
      architecture.getByRole("img", {
        name: "Diagram of Agent Compute Fabric’s pipeline: 12 stages from Agent to Egress relay.",
      }),
    ).toBeVisible();
    await architecture.getByText("The 12 stages as a list").click();
    const stages = architecture.locator("details ol > li");
    await expect(stages).toHaveCount(12);
    await expect(stages.first()).toContainText("Agent");
    await expect(stages.last()).toContainText("Egress relay");

    await expect(page.locator("#decisions")).toContainText("Confinement is observed, not assumed");
    await expect(page.locator("#next-steps")).toContainText(
      "Run the developer platform end to end against real microVMs",
    );

    await page.goto("/projects/pdf-rag");
    await expect(page.getByRole("link", { name: "Video walkthrough" })).toHaveAttribute(
      "href",
      "https://www.linkedin.com/feed/update/urn:li:activity:7335098599212494848/",
    );
  });

  test("every case-study image has alt text and loads", async ({ page }) => {
    for (const slug of ["pdf-rag", "iris"]) {
      await page.goto(`/projects/${slug}`);
      const images = page.locator("main img:not([aria-hidden='true'])");
      for (const image of await images.all()) {
        await image.scrollIntoViewIfNeeded();
        await expect(image).toHaveAttribute("alt", /\S/);
        await expect
          .poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth), {
            message: `${slug}: ${await image.getAttribute("alt")}`,
          })
          .toBeGreaterThan(0);
      }
    }
  });

  test("unknown, draft and placeholder slugs are real 404s that aren't indexed", async ({
    page,
  }) => {
    // arogya-ai and nexus9 are the seed's own drafts.
    for (const slug of [
      "does-not-exist",
      E2E_DRAFT_SLUG,
      "arogya-ai",
      "nexus9",
      "__placeholder__",
    ]) {
      const response = await page.goto(`/projects/${slug}`);
      expect(response?.status(), slug).toBe(404);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        "This page isn't part of the system.",
      );
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
      await expect(page.getByRole("banner")).toBeVisible();
    }
  });
});

test.describe("other pages", () => {
  test("about separates interests from research and shows education", async ({ page }) => {
    await page.goto("/about");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Taufeeq Ahmad");
    await expect(page.getByRole("heading", { name: "Education" })).toBeVisible();
    await expect(
      page.getByText("Maharishi University of Information Technology").first(),
    ).toBeVisible();
    await expect(page.getByText("not completed research")).toBeVisible();
  });

  test("résumé says the PDF is being updated until one is uploaded", async ({ page }) => {
    await page.goto("/resume");
    await expect(page.getByText("The PDF résumé is being updated.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Agent Compute Fabric" })).toBeVisible();
  });

  test("contact offers the form beside the direct methods", async ({ page }) => {
    await page.goto("/contact");
    await expect(page.getByRole("heading", { level: 2, name: "Send a message" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Send message" })).toBeVisible();
    const direct = page.getByRole("region", { name: "Or reach me directly" });
    await expect(direct.getByRole("link", { name: /GitHub/ }).first()).toBeVisible();
    await expect(direct.getByRole("link", { name: /LinkedIn/ }).first()).toHaveAttribute(
      "href",
      "https://www.linkedin.com/in/taufeeq-ahmed-gen-ai",
    );
  });

  test("hidden experience and unmatched URLs are 404s", async ({ page }) => {
    expect((await page.goto("/experience"))?.status()).toBe(404);
    expect((await page.goto("/this-route-does-not-exist"))?.status()).toBe(404);
    await expect(page.getByRole("link", { name: "Selected work" })).toBeVisible();
  });

  test("the sitemap lists published case studies only", async ({ request }) => {
    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toContain("/projects/emma</loc>");
    for (const draft of [E2E_DRAFT_SLUG, "arogya-ai", "nexus9"]) {
      expect(sitemap).not.toContain(draft);
    }
  });
});

test.describe("keyboard and navigation", () => {
  test("the skip link is the first stop and moves into the main content", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "Keyboard flow is checked on desktop.");
    await page.goto("/about");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to content" });
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => Boolean(document.activeElement?.closest("main")))).toBe(true);
  });

  test("the desktop nav marks the current section", async ({ page, isMobile }) => {
    test.skip(isMobile, "The desktop nav is hidden on small screens.");
    await page.goto("/projects/iris");
    const nav = page.getByRole("navigation", { name: "Primary" });
    await expect(nav.getByRole("link", { name: "Work" })).toHaveAttribute("aria-current", "page");
    await expect(nav.getByRole("link", { name: "About" })).not.toHaveAttribute("aria-current");
  });

  test("the mobile menu opens, closes on Esc, and closes after navigating", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "The menu button only exists on small screens.");
    await page.goto("/");
    const trigger = page.getByRole("button", { name: "Menu" });
    await expect(trigger).toHaveAttribute("aria-expanded", "false");

    await trigger.click();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    const menu = page.getByRole("navigation", { name: "Mobile" });
    await expect(menu.getByRole("link", { name: "Work" })).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toBeFocused();
    await expect(menu).toBeHidden();

    await trigger.click();
    await menu.getByRole("link", { name: "About" }).click();
    await expect(page).toHaveURL(/\/about$/);
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Taufeeq Ahmad");
  });
});
