import { accessibilityViolations } from "./support/axe";
import { resolveLocalSupabase } from "./support/local-supabase";
import { expect, test } from "./support/test";

/**
 * Automated WCAG 2.2 A/AA checks (axe-core) on every public page and on the
 * states a visitor can put them in, at desktop and phone sizes. Automated rules
 * find a part of what matters; keyboard paths, focus handling and the no-WebGL
 * and reduced-motion equivalents have their own specs (docs/accessibility.md).
 *
 * Reduced motion is on so that nothing is measured halfway through a fade.
 */
test.skip(!resolveLocalSupabase(), "Needs the local Supabase stack: run `pnpm db:start` first.");
test.use({ contextOptions: { reducedMotion: "reduce" } });

const PAGES = [
  "/",
  "/projects",
  "/projects/agent-compute-fabric",
  "/projects/emma",
  "/projects/pdf-rag",
  "/about",
  "/resume",
  "/contact",
  "/contact/not-sent",
  "/privacy",
  "/universe",
  "/this-route-does-not-exist",
  "/admin/login",
];

for (const path of PAGES) {
  test(`${path} has no automated accessibility failures`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeAttached();
    expect(await accessibilityViolations(page)).toEqual([]);
  });
}

test("the work directory's filtered and empty states", async ({ page }) => {
  await page.goto("/projects?q=voice&group=voice");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await accessibilityViolations(page)).toEqual([]);

  await page.goto("/projects?q=zzzz-no-such-project");
  await expect(page.getByRole("button", { name: /Clear/ })).toBeVisible();
  expect(await accessibilityViolations(page)).toEqual([]);
});

test("a case study with its stage list open", async ({ page }) => {
  await page.goto("/projects/emma");
  await page.getByText(/stages as a list$/).click();
  await expect(page.getByTestId("architecture-diagram").getByRole("listitem").last()).toBeVisible();
  expect(await accessibilityViolations(page)).toEqual([]);
});

test("the contact form with its errors showing", async ({ page }) => {
  await page.goto("/contact");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("alert").first()).toBeVisible();
  expect(await accessibilityViolations(page)).toEqual([]);
});

test("the universe with a system unfolded and a stage selected", async ({ page }) => {
  await page.goto("/universe?project=emma&stage=emergency-detector");
  await expect(page.getByRole("region", { name: "Selected stage" })).toBeVisible();
  expect(await accessibilityViolations(page)).toEqual([]);
});

test("the mobile menu, open", async ({ page, isMobile }) => {
  test.skip(!isMobile, "The menu button only exists on small screens.");
  await page.goto("/");
  await page.getByRole("button", { name: "Menu" }).click();
  await expect(page.getByRole("navigation", { name: "Mobile" })).toBeVisible();
  expect(await accessibilityViolations(page)).toEqual([]);
});

// Structure a screen-reader user moves by: one h1, no skipped heading level, and
// one each of the page's landmarks. Read from the page, not assumed from the layout.
for (const path of PAGES) {
  test(`${path} has an orderly heading outline and its landmarks`, async ({ page, isMobile }) => {
    test.skip(isMobile, "The outline is the same at every size.");
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeAttached();
    const outline = await page.evaluate(() => ({
      levels: Array.from(document.querySelectorAll("h1, h2, h3, h4, h5, h6"))
        // A dialog that isn't open is outside the page's outline.
        .filter((heading) => !heading.closest("dialog:not([open])"))
        .map((heading) => ({
          level: Number(heading.tagName[1]),
          text: heading.textContent?.trim().slice(0, 40) ?? "",
        })),
      main: document.querySelectorAll("main").length,
      banner: document.querySelectorAll("body > header, [role=banner]").length,
      unnamedNavs: Array.from(document.querySelectorAll("nav")).filter(
        (nav) => !nav.getAttribute("aria-label") && !nav.getAttribute("aria-labelledby"),
      ).length,
      lang: document.documentElement.lang,
    }));

    expect(outline.levels.filter((heading) => heading.level === 1)).toHaveLength(1);
    const skipped = outline.levels.filter(
      (heading, index) => index > 0 && heading.level > outline.levels[index - 1]!.level + 1,
    );
    expect(skipped, "headings that skip a level").toEqual([]);
    expect(outline.levels.filter((heading) => heading.text === "")).toEqual([]);
    expect(outline.main, "one main landmark").toBe(1);
    // With several navigation regions on a page, each needs a name to tell them apart.
    expect(outline.unnamedNavs, "navigation regions without a name").toBe(0);
    expect(outline.lang).toBe("en");
  });
}

test("nothing sticks out past the edge of a 360 px screen", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Checked once, at the narrowest width the site supports.");
  await page.setViewportSize({ width: 360, height: 740 });
  const overflowing: Record<string, number> = {};
  for (const path of PAGES) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeAttached();
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    if (width > 360) overflowing[path] = width;
  }
  expect(overflowing, "pages wider than the screen, in px").toEqual({});
});
