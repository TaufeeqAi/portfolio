import type { Page } from "@playwright/test";
import { resolveLocalSupabase } from "./support/local-supabase";
import { expect, test } from "./support/test";

/**
 * Budgets a change can break without anyone noticing: how much script a page
 * sends, whether anything shifts while it loads, whether images reserve their
 * space, and what may be cached. Lab timings (LCP, INP) come from Lighthouse
 * and are recorded in docs/performance.md; this spec guards their causes.
 */
test.skip(!resolveLocalSupabase(), "Needs the local Supabase stack: run `pnpm db:start` first.");

const KB = 1024;
/** Compressed script per page, as sent on a first visit. Measured sizes are in docs/performance.md. */
const SCRIPT_BUDGETS: Record<string, number> = {
  "/": 300 * KB,
  "/projects": 260 * KB,
  "/projects/emma": 260 * KB,
  "/about": 240 * KB,
  "/resume": 240 * KB,
  "/contact": 260 * KB,
  "/privacy": 240 * KB,
};

type Weight = { script: number; styles: number; fonts: number; origins: string[] };

/** Loads `path` in a browser with an empty cache and adds up what it downloaded. */
async function firstVisit(page: Page, path: string): Promise<Weight> {
  const weight: Weight = { script: 0, styles: 0, fonts: 0, origins: [] };
  const pending: Promise<void>[] = [];
  page.on("requestfinished", (request) => {
    pending.push(
      (async () => {
        const url = new URL(request.url());
        if (!weight.origins.includes(url.origin)) weight.origins.push(url.origin);
        const sizes = await request.sizes().catch(() => null);
        if (!sizes) return;
        const type = request.resourceType();
        if (type === "script" || url.pathname.endsWith(".js")) {
          weight.script += sizes.responseBodySize;
        } else if (type === "stylesheet") weight.styles += sizes.responseBodySize;
        else if (type === "font") weight.fonts += sizes.responseBodySize;
      })(),
    );
  });
  await page.goto(path, { waitUntil: "networkidle" });
  await Promise.all(pending);
  return weight;
}

/** Adds up layout shifts that no input caused, as the Core Web Vital does. */
async function watchLayoutShift(page: Page) {
  await page.addInitScript(() => {
    const state = window as unknown as { __shift: number };
    state.__shift = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as unknown as {
        value: number;
        hadRecentInput: boolean;
      }[]) {
        if (!entry.hadRecentInput) state.__shift += entry.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
}

test.describe("page weight", () => {
  test.skip(({ isMobile }) => isMobile, "The same files are sent to every screen.");

  for (const [path, budget] of Object.entries(SCRIPT_BUDGETS)) {
    test(`${path} stays inside its script budget and calls no third party`, async ({
      page,
      baseURL,
    }) => {
      const weight = await firstVisit(page, path);
      expect(weight.script, "script was measured").toBeGreaterThan(0);
      expect(weight.script, `script on ${path}, in bytes`).toBeLessThanOrEqual(budget);
      expect(weight.styles, "one small stylesheet").toBeLessThanOrEqual(30 * KB);
      expect(weight.fonts, "self-hosted fonts").toBeLessThanOrEqual(120 * KB);
      // Fonts, scripts, styles and images all come from the site itself.
      expect(weight.origins).toEqual([new URL(baseURL!).origin]);
    });
  }

  test("fonts are self-hosted, preloaded, and swap in without hiding text", async ({ page }) => {
    await page.goto("/about");
    const preloaded = page.locator('link[rel="preload"][as="font"]');
    expect(await preloaded.count()).toBeGreaterThan(0);
    for (const href of await preloaded.evaluateAll((links) =>
      links.map((link) => link.getAttribute("href") ?? ""),
    )) {
      expect(href).toMatch(/^\/_next\/static\/.+\.woff2$/);
    }
    // The metric-matched local fallbacks are system fonts: only downloaded faces count.
    const display = await page.evaluate(() =>
      Array.from(document.fonts)
        .filter((face) => !/ Fallback$/.test(face.family.replace(/["']/g, "")))
        .map((face) => `${face.family}: ${face.display}`),
    );
    expect(display.length).toBeGreaterThan(0);
    expect(display.filter((face) => !face.endsWith(": swap"))).toEqual([]);
  });

  test("built files are cached for a year; pages are cached and revalidated", async ({
    request,
  }) => {
    const home = await request.get("/");
    expect(home.headers()["cache-control"]).toMatch(/s-maxage=\d+, stale-while-revalidate=\d+/);
    const html = await home.text();
    const script = /\/_next\/static\/[^"']+\.js/.exec(html)?.[0];
    const font = /\/_next\/static\/[^"']+\.woff2/.exec(html)?.[0];
    for (const asset of [script, font]) {
      expect(asset).toBeTruthy();
      const response = await request.get(asset!);
      expect(response.headers()["cache-control"], asset).toBe(
        "public, max-age=31536000, immutable",
      );
    }
    // Nothing signed-in or per-visitor may be stored by a shared cache.
    for (const path of ["/admin/login", "/api/contact"]) {
      const response = await request.get(path);
      expect(response.headers()["cache-control"] ?? "", path).not.toMatch(/s-maxage|public/);
    }
  });
});

test.describe("layout stability", () => {
  for (const path of ["/", "/projects", "/projects/emma", "/projects/iris", "/about", "/contact"]) {
    test(`${path} doesn't shift while it loads or scrolls`, async ({ page }) => {
      await watchLayoutShift(page);
      await page.goto(path, { waitUntil: "networkidle" });
      // Scroll the whole page, so lazy images and held-back sections all arrive.
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 300) {
          window.scrollTo(0, y);
          await new Promise((resolve) => setTimeout(resolve, 50));
        }
      });
      await page.waitForTimeout(400);
      const shift = await page.evaluate(() => (window as unknown as { __shift: number }).__shift);
      expect(shift, "cumulative layout shift").toBeLessThanOrEqual(0.1);
    });
  }

  // What the page's largest paint is, and when: text that fades in from nothing, or
  // that a script has to reveal, is only counted seconds later on a slow phone.
  for (const [path, element] of [
    ["/", "H1"],
    ["/projects", ""],
    ["/projects/emma", ""],
  ] as const) {
    test(`${path}: the largest paint is part of the first frame`, async ({ page }) => {
      await page.addInitScript(() => {
        const state = window as unknown as { __largest: { at: number; tag: string } | null };
        state.__largest = null;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as unknown as {
            startTime: number;
            element: Element | null;
          }[]) {
            state.__largest = { at: entry.startTime, tag: entry.element?.tagName ?? "" };
          }
        }).observe({ type: "largest-contentful-paint", buffered: true });
      });
      await page.goto(path, { waitUntil: "networkidle" });
      // Long enough for the intro to finish and anything late to repaint.
      await page.waitForTimeout(2_500);
      const { largest, firstPaint } = await page.evaluate(() => ({
        largest: (window as unknown as { __largest: { at: number; tag: string } | null }).__largest,
        firstPaint: performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0,
      }));
      expect(largest, "a largest paint was recorded").not.toBeNull();
      if (element) expect(largest!.tag).toBe(element);
      expect(firstPaint).toBeGreaterThan(0);
      expect(
        largest!.at - firstPaint,
        "ms between the first paint and the largest one",
      ).toBeLessThan(100);
    });
  }

  test("every image reserves its space and comes from the image optimiser", async ({ page }) => {
    const problems: string[] = [];
    let images = 0;
    for (const path of ["/", "/about", "/projects/emma", "/projects/iris", "/projects/pdf-rag"]) {
      await page.goto(path);
      const found = await page.locator("main img").evaluateAll((elements) =>
        (elements as HTMLImageElement[]).map((image) => ({
          src: image.getAttribute("src") ?? "",
          sized: Boolean(image.getAttribute("width") && image.getAttribute("height")),
          fills: image.dataset.nimg === "fill",
          lazy: image.loading === "lazy",
          responsive: Boolean(image.getAttribute("srcset")),
        })),
      );
      images += found.length;
      for (const image of found) {
        const where = `${path} ${image.src.slice(0, 60)}`;
        if (!image.sized && !image.fills) problems.push(`${where}: no width and height`);
        if (!image.src.startsWith("/_next/image")) problems.push(`${where}: not optimised`);
        if (!image.responsive) problems.push(`${where}: no srcset`);
      }
    }
    expect(problems).toEqual([]);
    // A database with no uploads (CI's, built from the seed alone) has nothing to measure.
    test.skip(images === 0, "No uploaded images in this database: run `pnpm media:sync --local`.");
  });
});
