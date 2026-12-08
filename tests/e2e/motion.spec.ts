import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/test";
import { resolveLocalSupabase } from "./support/local-supabase";

/**
 * Motion (docs/motion.md): the hero's CSS intro, the home page's scroll
 * reveals and the cards' hover and focus response, and the rules that keep all
 * of it optional. The default runs allow motion; the reduced-motion and
 * no-JavaScript groups check that nothing depends on it.
 */
test.skip(!resolveLocalSupabase(), "Needs the local Supabase stack: run `pnpm db:start` first.");

const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const introScope = (page: Page) => page.locator("[data-intro]");
const revealItems = (page: Page) => page.locator("[data-reveal]");
const opacity = (locator: Locator) => locator.evaluate((el) => getComputedStyle(el).opacity);
const animationName = (locator: Locator) =>
  locator.evaluate((el) => getComputedStyle(el).animationName);
const allOpacities = (page: Page) =>
  revealItems(page).evaluateAll((items) => items.map((item) => getComputedStyle(item).opacity));

/** GSAP loads once the page is idle; the scope then counts the items it holds back. */
async function revealsReady(page: Page) {
  await expect(page.locator("[data-reveal-waiting]")).toBeAttached({ timeout: 15_000 });
}

/**
 * Scrolls a step at a time to the bottom, the way a reader would. After a Back
 * navigation the browser may restore an earlier position partway through, so
 * it keeps going until the page really is at its end.
 */
async function readToTheEnd(page: Page) {
  const step = (page.viewportSize()?.height ?? 800) * 0.7;
  const atTheEnd = () =>
    page.evaluate(
      () => window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2,
    );
  for (let steps = 0; steps < 80; steps += 1) {
    await page.mouse.wheel(0, step);
    await page.waitForTimeout(120);
    if (await atTheEnd()) return;
  }
}

test.describe("with motion", () => {
  test("the hero's text is on the page from the first paint, and its intro plays once", async ({
    page,
    isMobile,
  }) => {
    await page.goto("/");
    await expect(heading(page)).toBeVisible();
    // While the intro plays, the headline rises in without fading (it is the page's
    // largest text); afterwards the CSS animation is gone for good.
    const first = await page.evaluate(() => ({
      intro: document.querySelector("[data-intro]")?.getAttribute("data-intro"),
      name: getComputedStyle(document.querySelector("h1")!).animationName,
      opacity: getComputedStyle(document.querySelector("h1")!).opacity,
    }));
    if (first.intro === "play") expect(first.name).toBe("intro-lift");
    expect(first.opacity).toBe("1");
    await expect(introScope(page)).toHaveAttribute("data-intro", "done");
    expect(await animationName(heading(page))).toBe("none");
    expect(await opacity(heading(page))).toBe("1");

    // Once is enough: the return trip below uses the desktop navigation.
    if (isMobile) return;
    // Next.js keeps the home page while another is shown; coming back doesn't replay the intro.
    await page
      .getByRole("navigation", { name: "Primary" })
      .getByRole("link", { name: "About" })
      .click();
    await expect(page).toHaveURL(/\/about$/);
    await page
      .getByRole("link", { name: /Taufeeq Ahmad/ })
      .first()
      .click();
    await expect(page).toHaveURL(/\/$/);
    await expect(introScope(page)).toHaveAttribute("data-intro", "done");
    expect(await animationName(heading(page))).toBe("none");
  });

  test("sections below the fold come in as they're reached, and none is left behind", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(String(error)));
    await page.goto("/");
    await revealsReady(page);

    const work = page.locator("#work [data-reveal]").first();
    expect(await opacity(work)).toBe("0");
    const waiting = Number(
      await page.locator("[data-reveal-waiting]").getAttribute("data-reveal-waiting"),
    );
    expect(waiting).toBeGreaterThan(3);

    await page.locator("#work").scrollIntoViewIfNeeded();
    await expect.poll(() => opacity(work)).toBe("1");

    await readToTheEnd(page);
    await expect
      .poll(() => allOpacities(page))
      .toEqual(Array(await revealItems(page).count()).fill("1"));
    await expect(page.locator("[data-reveal-waiting]")).toHaveAttribute("data-reveal-waiting", "0");
    expect(errors).toEqual([]);
  });

  test("a jump to the end of the page shows everything it passed", async ({ page }) => {
    await page.goto("/");
    await revealsReady(page);
    await page.keyboard.press("End");
    await expect
      .poll(() => allOpacities(page))
      .toEqual(Array(await revealItems(page).count()).fill("1"));
  });

  test("keyboard focus shows a held-back card at once", async ({ page, isMobile }) => {
    test.skip(isMobile, "Keyboard flow is checked on desktop.");
    await page.goto("/");
    await revealsReady(page);
    const item = page.locator("#work li[data-reveal]").last();
    expect(await opacity(item)).toBe("0");

    const link = item.getByRole("link").first();
    await link.focus();
    // No waiting for an animation: the focused card is fully there straight away.
    expect(await opacity(item)).toBe("1");
    await expect(link).toBeFocused();
    await expect(link).toBeInViewport();
  });

  test("a case study and back again leaves the reveals working", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(String(error)));
    await page.goto("/");
    await revealsReady(page);
    await page.locator("#work").scrollIntoViewIfNeeded();
    const featured = page.locator("#work [data-reveal]").nth(1);
    await expect.poll(() => opacity(featured)).toBe("1");

    await featured.getByRole("link").first().click();
    await expect(page).toHaveURL(/\/projects\/[a-z-]+$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);

    // What was shown stays shown; the rest still comes in.
    expect(await opacity(featured)).toBe("1");
    await readToTheEnd(page);
    await expect
      .poll(() => allOpacities(page))
      .toEqual(Array(await revealItems(page).count()).fill("1"));
    expect(errors).toEqual([]);
  });

  test("a card rises a little on hover and on keyboard focus", async ({ page, isMobile }) => {
    test.skip(isMobile, "Touch screens have no hover; focus is checked on desktop.");
    await page.goto("/");
    const card = page.locator("#work article").nth(1);
    await card.scrollIntoViewIfNeeded();
    const item = page.locator("#work li[data-reveal]").first();
    await expect.poll(() => opacity(item)).toBe("1");
    expect(await card.evaluate((el) => getComputedStyle(el).translate)).toBe("none");

    await card.hover();
    await expect.poll(() => card.evaluate((el) => getComputedStyle(el).translate)).toBe("0px -2px");

    await page.mouse.move(0, 0);
    await expect.poll(() => card.evaluate((el) => getComputedStyle(el).translate)).toBe("none");
    await card.getByRole("link").first().focus();
    await expect.poll(() => card.evaluate((el) => getComputedStyle(el).translate)).toBe("0px -2px");
  });

  test("the intro and the reveals move nothing in the layout", async ({ page }) => {
    await page.addInitScript(() => {
      const shifts: number[] = [];
      (window as { __shifts?: number[] }).__shifts = shifts;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as (PerformanceEntry & {
          value: number;
          hadRecentInput: boolean;
        })[]) {
          if (!entry.hadRecentInput) shifts.push(entry.value);
        }
      }).observe({ type: "layout-shift", buffered: true });
    });
    await page.goto("/");
    await revealsReady(page);
    await expect(introScope(page)).toHaveAttribute("data-intro", "done");
    await readToTheEnd(page);
    await expect
      .poll(() => allOpacities(page))
      .toEqual(Array(await revealItems(page).count()).fill("1"));
    const total = await page.evaluate(() =>
      ((window as { __shifts?: number[] }).__shifts ?? []).reduce((sum, value) => sum + value, 0),
    );
    expect(total).toBeLessThan(0.01);
  });
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("nothing moves: no intro, nothing held back, no lift", async ({ page, isMobile }) => {
    await page.goto("/");
    expect(await animationName(heading(page))).toBe("none");
    expect(await opacity(heading(page))).toBe("1");

    // Give GSAP every chance to load (the page goes idle within 2 s): it must hold nothing back.
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(2_500);
    await expect(page.locator("[data-reveal-waiting]")).toHaveCount(0);
    expect(new Set(await allOpacities(page))).toEqual(new Set(["1"]));

    if (isMobile) return;
    const card = page.locator("#work article").nth(1);
    await card.hover();
    await page.waitForTimeout(400);
    expect(await card.evaluate((el) => getComputedStyle(el).translate)).toBe("none");
  });
});

test.describe("with JavaScript off", () => {
  test.use({ javaScriptEnabled: false });

  test("every section is visible, and the intro still finishes", async ({ page }) => {
    await page.goto("/");
    await expect.poll(() => opacity(heading(page))).toBe("1");
    await expect
      .poll(() =>
        page
          .locator("#hero-heading ~ p")
          .first()
          .evaluate((el) => getComputedStyle(el).opacity),
      )
      .toBe("1");
    expect(new Set(await allOpacities(page))).toEqual(new Set(["1"]));
  });
});
