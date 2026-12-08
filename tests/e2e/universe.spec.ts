import type { Page } from "@playwright/test";
import { expect, test } from "./support/test";
import { tabTo } from "./support/keyboard";
import { E2E_DRAFT_SLUG, resolveLocalSupabase } from "./support/local-supabase";

/**
 * The Systems Universe (/universe): an opt-in 3D layer over a panel that works
 * on its own. Headless Chromium draws WebGL in software (SwiftShader), which
 * counts as "no GPU", so by default every test here gets the static tier: the
 * panel and the diagrams. Tests that need the scene make WebGL report a
 * hardware renderer, and it then really renders, in software.
 *
 * The seed gives each flagship a pipeline; these tests walk through EMMA's
 * (11 stages, one alert branch). A project without one, such as the CMS
 * test's, links straight to its case study (see admin-cms.spec.ts).
 */
test.skip(!resolveLocalSupabase(), "Needs the local Supabase stack: run `pnpm db:start` first.");

const EMMA_STAGES = 11;
/** SwiftShader needs a while to compile the scene's shaders on a busy machine. */
const SCENE_TIMEOUT = 60_000;

async function reportHardwareGpu(page: Page) {
  await page.addInitScript(() => {
    for (const prototype of [WebGL2RenderingContext.prototype, WebGLRenderingContext.prototype]) {
      const getParameter = prototype.getParameter;
      prototype.getParameter = function (this: WebGLRenderingContext, name: number) {
        // UNMASKED_RENDERER_WEBGL, RENDERER
        if (name === 0x9246 || name === 0x1f01) return "ANGLE (E2E hardware GPU)";
        return getParameter.call(this, name);
      } as typeof getParameter;
    }
  });
}

async function disableWebGL(page: Page) {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...rest: unknown[]
    ) {
      if (type.includes("webgl")) return null;
      return (getContext as (...args: unknown[]) => RenderingContext | null).call(
        this,
        type,
        ...rest,
      );
    } as typeof getContext;
  });
}

const universe = (page: Page) => page.getByTestId("universe");
const panel = (page: Page) => page.getByRole("complementary");
const status = (page: Page) => universe(page).getByRole("status");
const emmaButton = (page: Page) => panel(page).getByRole("button", { name: /EMMA/ });
const stageButtons = (page: Page) => panel(page).getByRole("list").last().getByRole("button");
const stageButton = (page: Page, label: string) =>
  panel(page).getByRole("button", { name: new RegExp(label) });
const selectedStage = (page: Page) => page.getByRole("region", { name: "Selected stage" });
const diagram = (page: Page) =>
  page.getByRole("img", { name: /Diagram of EMMA.s pipeline: 11 stages from Caller audio/ });
const marker = (page: Page, name: "__universeScene" | "__universeEffects") =>
  page.evaluate(
    (key) => (window as unknown as Record<string, boolean | undefined>)[key] ?? false,
    name,
  );

async function openLiveScene(page: Page, path = "/universe") {
  await reportHardwareGpu(page);
  await page.goto(path);
  await expect(universe(page)).toHaveAttribute("data-scene", "live", { timeout: SCENE_TIMEOUT });
}

test.describe("the HTML universe", () => {
  test.describe("with JavaScript off", () => {
    test.use({ javaScriptEnabled: false });

    test("every system and every stage works as plain HTML", async ({ page }) => {
      await page.goto("/universe");
      await expect(
        page.getByRole("heading", { level: 1, name: "Systems Universe" }),
      ).toBeAttached();
      await expect(panel(page).getByRole("heading", { name: "Explore the systems" })).toBeVisible();
      await expect(page.locator("canvas")).toHaveCount(0);

      // Every flagship's architecture unfolds.
      await expect(
        panel(page).getByRole("button", { name: /Unfold the architecture/ }),
      ).toHaveCount(5);

      // EMMA unfolds through an ordinary form submission.
      await emmaButton(page).click();
      await expect(page).toHaveURL(/\/universe\?project=emma$/);
      await expect(page.getByRole("heading", { level: 2, name: "EMMA" })).toBeVisible();
      await expect(
        page.getByText("Illustrative visualization of the system’s documented architecture"),
      ).toBeVisible();
      await expect(diagram(page)).toBeVisible();
      await expect(stageButtons(page)).toHaveCount(EMMA_STAGES);
      await expect(
        panel(page).getByRole("link", { name: "Read the full case study for EMMA" }),
      ).toHaveAttribute("href", "/projects/emma");

      await stageButton(page, "Cross-encoder rerank").click();
      await expect(page).toHaveURL(/\/universe\?project=emma&stage=rerank$/);
      await expect(stageButton(page, "Cross-encoder rerank")).toHaveAttribute(
        "aria-current",
        "step",
      );
      await expect(selectedStage(page)).toContainText("Stage 7 of 11");
      await expect(selectedStage(page)).toContainText("bge-reranker-v2-m3");

      await panel(page).getByRole("link", { name: "All systems" }).click();
      await expect(page).toHaveURL(/\/universe$/);
      await expect(panel(page).getByRole("heading", { name: "Explore the systems" })).toBeVisible();
    });

    test("a deep link opens its system and stage; unknown ones fall back", async ({ page }) => {
      await page.goto("/universe?project=emma&stage=emergency-detector");
      await expect(selectedStage(page)).toContainText("Stage 4 of 11 · Gate");
      await expect(selectedStage(page)).toContainText("before any LLM call");
      // The alert branch is named in words, not only drawn in its own colour and dashes.
      await page.goto("/universe?project=emma&stage=escalation");
      await expect(selectedStage(page)).toContainText("Stage 5 of 11 · Output · Alert path");
      await expect(stageButton(page, "Escalation")).toContainText("Alert");

      for (const path of ["/universe?project=nope", `/universe?project=${E2E_DRAFT_SLUG}`]) {
        await page.goto(path);
        await expect(
          panel(page).getByRole("heading", { name: "Explore the systems" }),
          path,
        ).toBeVisible();
      }
      await page.goto("/universe?project=emma&stage=nope");
      await expect(page.getByRole("heading", { level: 2, name: "EMMA" })).toBeVisible();
      await expect(stageButtons(page).and(page.locator("[aria-current]"))).toHaveCount(0);
    });
  });

  test("without WebGL the diagrams stay, with a note, and no 3D code loads", async ({ page }) => {
    await disableWebGL(page);
    await page.goto("/universe?project=emma");
    await expect(universe(page)).toHaveAttribute("data-tier", "static");
    await expect(universe(page)).toHaveAttribute("data-scene", "static");
    await expect(status(page)).toHaveText(/3D unavailable/);
    await expect(diagram(page)).toBeVisible();
    await expect(page.locator("canvas")).toHaveCount(0);
    expect(await marker(page, "__universeScene")).toBe(false);
    // There is nothing to switch on.
    await expect(page.getByRole("button", { name: "3D" })).toHaveCount(0);
  });

  test("Save-Data keeps the diagrams even with a GPU", async ({ page }) => {
    await reportHardwareGpu(page);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "connection", { value: { saveData: true } });
    });
    await page.goto("/universe");
    await expect(universe(page)).toHaveAttribute("data-tier", "static");
    await expect(status(page)).toHaveText(/save data/);
    expect(await marker(page, "__universeScene")).toBe(false);
  });

  test("keyboard: every system and stage, Esc to collapse, Esc again to Exit", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "Once is enough.");
    await disableWebGL(page);
    await page.goto("/universe");
    await expect(universe(page)).toHaveAttribute("data-tier", "static");

    await page.getByRole("link", { name: "Exit" }).focus();
    // Exit, then the systems in order: EMMA is the only one with a pipeline.
    let reached = false;
    for (let step = 0; step < 12 && !reached; step += 1) {
      await page.keyboard.press("Tab");
      reached = await emmaButton(page).evaluate((element) => element === document.activeElement);
    }
    expect(reached, "EMMA's button is reachable with Tab").toBe(true);
    expect(
      await emmaButton(page).evaluate((element) => getComputedStyle(element).outlineStyle),
      "the focused button shows a focus ring",
    ).toBe("solid");

    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/universe\?project=emma$/);
    const heading = page.getByRole("heading", { level: 2, name: "EMMA" });
    await expect(heading, "focus moves to the unfolded system").toBeFocused();
    await expect(page.getByText(/EMMA: architecture unfolded, 11 stages\./)).toBeAttached();

    // Into the stage list: every stage is a button.
    await stageButtons(page).first().focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/universe\?project=emma&stage=caller-audio$/);
    await expect(stageButtons(page).first()).toHaveAttribute("aria-current", "step");
    await expect(stageButtons(page).first()).toBeFocused();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Space");
    await expect(page).toHaveURL(/stage=voice-activity$/);
    await expect(selectedStage(page)).toContainText("Stage 2 of 11");
    await expect(diagram(page)).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(/\/universe$/);
    await expect(emmaButton(page), "focus returns to the system it left").toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("link", { name: "Exit" })).toBeFocused();
  });

  test("keyboard: on to the case study, back to the same system, and out", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "Once is enough.");
    await disableWebGL(page);
    await page.goto("/universe?project=emma&stage=rerank");
    await tabTo(page, panel(page).getByRole("link", { name: "Read the full case study for EMMA" }));
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/projects\/emma$/);
    await expect(page.getByRole("heading", { level: 1, name: "EMMA" })).toBeVisible();

    // Back returns to the system and stage the visitor left.
    await page.goBack();
    await expect(page).toHaveURL(/\/universe\?project=emma&stage=rerank$/);
    await expect(selectedStage(page)).toContainText("Cross-encoder rerank");
    await tabTo(page, page.getByRole("link", { name: "Exit" }));
    await page.keyboard.press("Enter");
    await expect(page).not.toHaveURL(/\/universe/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("Back and Exit leave the universe for the page the visitor came from", async ({ page }) => {
    await disableWebGL(page);
    await page.goto("/projects");
    await page.goto("/universe");
    await emmaButton(page).click();
    await stageButton(page, "Text to speech").click();
    await expect(page).toHaveURL(/\/universe\?project=emma&stage=text-to-speech$/);

    // Selections replace the history entry: one Back leaves the universe.
    await page.goBack();
    await expect(page).toHaveURL(/\/projects$/);
    await page.goForward();
    await expect(page).toHaveURL(/\/universe\?project=emma&stage=text-to-speech$/);
    await expect(selectedStage(page)).toContainText("Text to speech");

    await page.getByRole("link", { name: "Exit" }).click();
    await expect(page).toHaveURL(/\/projects$/);

    // Arriving from nowhere, Exit goes home.
    const fresh = await page.context().newPage();
    await fresh.goto("/universe");
    await fresh.getByRole("link", { name: "Exit" }).click();
    await expect(fresh).toHaveURL(/\/$/);
    await fresh.close();
  });

  test("the universe's code loads on no other route", async ({ page }) => {
    await reportHardwareGpu(page);
    for (const path of ["/", "/projects", "/projects/emma", "/about"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      expect(await marker(page, "__universeScene"), path).toBe(false);
    }
  });
});

test.describe("with the 3D scene", () => {
  test.describe.configure({ timeout: 150_000 });

  test("the scene fades in over the panel's view and follows every selection", async ({
    page,
    isMobile,
  }) => {
    await reportHardwareGpu(page);
    await page.goto("/universe");
    // The panel works before the scene arrives.
    await expect(emmaButton(page)).toBeVisible();
    await expect(universe(page)).toHaveAttribute("data-scene", "live", { timeout: SCENE_TIMEOUT });
    await expect(universe(page).locator("canvas")).toBeVisible();
    expect(await marker(page, "__universeScene")).toBe(true);
    if (isMobile) {
      await expect(universe(page)).toHaveAttribute("data-tier", "reduced");
      expect(await marker(page, "__universeEffects"), "no post-processing on phones").toBe(false);
    }

    await emmaButton(page).click();
    await expect(page).toHaveURL(/\/universe\?project=emma$/);
    // The stage labels are placed over their modules once the pipeline has unfolded.
    const label = page.locator('[data-label="stage:rerank"]');
    await expect
      .poll(
        async () => Number(await label.evaluate((element) => getComputedStyle(element).opacity)),
        {
          timeout: SCENE_TIMEOUT,
        },
      )
      .toBeGreaterThan(0.9);
    const canvas = await universe(page).locator("canvas").boundingBox();
    const placed = await label.boundingBox();
    expect(canvas && placed).toBeTruthy();
    expect(placed!.x).toBeGreaterThanOrEqual(canvas!.x - placed!.width);
    expect(placed!.y).toBeGreaterThanOrEqual(canvas!.y);
    expect(placed!.y + placed!.height).toBeLessThanOrEqual(canvas!.y + canvas!.height);

    await stageButton(page, "Emergency detector").click();
    await expect(page).toHaveURL(/stage=emergency-detector$/);
    await expect(label.locator("span").first()).toHaveAttribute("data-dimmed", "true");
    await expect(
      page.locator('[data-label="stage:emergency-detector"] span').first(),
    ).toHaveAttribute("data-active", "true");

    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(/\/universe$/);
    await expect(panel(page).getByRole("heading", { name: "Explore the systems" })).toBeVisible();
  });

  test("a deep link opens straight into the system", async ({ page, isMobile }) => {
    test.skip(isMobile, "Once is enough.");
    await openLiveScene(page, "/universe?project=emma&stage=retrieval");
    await expect(stageButton(page, "Tenant-isolated retrieval")).toHaveAttribute(
      "aria-current",
      "step",
    );
    await expect(page.locator('[data-label="stage:retrieval"]')).toBeAttached();
  });

  test("packets stream while a system is unfolded", async ({ page, isMobile }) => {
    test.skip(isMobile, "Once is enough.");
    await openLiveScene(page, "/universe?project=emma");
    const canvas = universe(page).locator("canvas");
    // Let the unfold finish, then compare two moments.
    await page.waitForTimeout(2500);
    const before = await canvas.screenshot();
    await page.waitForTimeout(1200);
    expect(Buffer.compare(before, await canvas.screenshot())).not.toBe(0);
  });

  test("a device that can't keep up steps down to the reduced tier", async ({ page, isMobile }) => {
    test.skip(isMobile, "Phones start at the reduced tier.");
    // Every animation frame callback takes 25 ms: well under 45 fps.
    await page.addInitScript(() => {
      const request = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (callback) =>
        request((time) => {
          const end = performance.now() + 25;
          while (performance.now() < end) {
            // Busy-wait: a slow GPU, as far as frame pacing can tell.
          }
          callback(time);
        });
    });
    await openLiveScene(page);
    await expect(universe(page)).toHaveAttribute("data-tier", "reduced", { timeout: 30_000 });
    await expect(universe(page)).toHaveAttribute("data-scene", "live");
  });

  test("a lost WebGL context hands back to the diagrams, and the scene returns", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "Once is enough.");
    await openLiveScene(page, "/universe?project=emma");
    const picture = diagram(page).locator("..");
    await expect(picture).toHaveCSS("opacity", "0");
    await page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>("[data-testid=universe] canvas")!;
      const extension = canvas.getContext("webgl2")!.getExtension("WEBGL_lose_context")!;
      (window as unknown as { lostContext: WEBGL_lose_context }).lostContext = extension;
      extension.loseContext();
    });
    await expect(universe(page)).toHaveAttribute("data-scene", "lost");
    await expect(status(page)).toHaveText(/3D paused/);
    await expect(picture).toHaveCSS("opacity", "1");
    await expect(stageButtons(page)).toHaveCount(EMMA_STAGES);

    await page.evaluate(() =>
      (window as unknown as { lostContext: WEBGL_lose_context }).lostContext.restoreContext(),
    );
    await expect(universe(page)).toHaveAttribute("data-scene", "live");
    await expect(picture).toHaveCSS("opacity", "0");
  });

  test("the visitor can turn 3D off, and the choice is remembered", async ({ page, isMobile }) => {
    test.skip(isMobile, "Once is enough.");
    await openLiveScene(page);
    const toggle = page.getByRole("button", { name: "3D" });
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await toggle.click();
    await expect(universe(page)).toHaveAttribute("data-tier", "static");
    await expect(status(page)).toHaveText("3D is off. Showing diagrams.");
    await expect(page.locator("canvas")).toHaveCount(0);

    await page.reload();
    await expect(universe(page)).toHaveAttribute("data-tier", "static");
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await toggle.click();
    await expect(universe(page)).toHaveAttribute("data-scene", "live", { timeout: SCENE_TIMEOUT });
  });

  test.describe("with reduced motion", () => {
    test.use({ reducedMotion: "reduce" });

    test("nothing moves on its own: no flights, no streaming packets", async ({
      page,
      isMobile,
    }) => {
      test.skip(isMobile, "Once is enough.");
      await openLiveScene(page);
      await expect(universe(page)).toHaveAttribute("data-motion", "reduced");
      await emmaButton(page).click();
      await expect(page.getByRole("heading", { level: 2, name: "EMMA" })).toBeVisible();
      // The cut and its short crossfade are over well within a second.
      await page.waitForTimeout(1000);
      const canvas = universe(page).locator("canvas");
      const before = await canvas.screenshot();
      await page.waitForTimeout(1200);
      expect(Buffer.compare(before, await canvas.screenshot())).toBe(0);
      // Still complete: every stage, with its explanation on request.
      await stageButton(page, "Escalation").click();
      await expect(selectedStage(page)).toContainText("escalated here");
    });
  });
});
