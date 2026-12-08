import type { Page } from "@playwright/test";
import { expect, test } from "./support/test";
import { resolveLocalSupabase } from "./support/local-supabase";

/**
 * The hero's Systems Constellation, a progressive enhancement over a static
 * poster. Headless Chromium draws WebGL in software (SwiftShader), which the
 * hero treats as "no GPU": by default every test here sees the poster. Tests
 * that need the 3D scene make WebGL report a hardware renderer, and the scene
 * then really renders, in software.
 */
test.skip(!resolveLocalSupabase(), "Needs the local Supabase stack: run `pnpm db:start` first.");

const SLUGS = ["agent-compute-fabric", "emma", "koyalai", "iris", "pdf-rag"];
const TITLES = ["Agent Compute Fabric", "EMMA", "KoyalAI", "Iris", "Multi-Agentic PDF RAG"];
/** SwiftShader needs a few seconds to compile shaders on a busy machine. */
const SCENE_TIMEOUT = 30_000;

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

const sceneBox = (page: Page) => page.locator("[data-scene]");
const poster = (page: Page) => sceneBox(page).locator("svg").first();
const constellationLinks = (page: Page) =>
  page.getByRole("navigation", { name: "Systems in the constellation" }).getByRole("link");
/** three.js marks the window when its module loads. */
const threeLoaded = (page: Page) =>
  page.evaluate(() => (window as { __THREE__?: string }).__THREE__ ?? null);

/** Where a node sits on screen: the centre of its reticle, which the scene is framed to match. */
async function nodeCenter(page: Page, slug: string) {
  await sceneBox(page).scrollIntoViewIfNeeded();
  const box = await page.locator(`[data-node="${slug}"]`).boundingBox();
  if (!box) throw new Error(`No reticle for ${slug}`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function openLiveScene(page: Page) {
  await reportHardwareGpu(page);
  await page.goto("/");
  await expect(sceneBox(page)).toHaveAttribute("data-scene", "live", { timeout: SCENE_TIMEOUT });
}

test.describe("without the 3D scene", () => {
  test("without WebGL the hero keeps the static constellation and every project link", async ({
    page,
    isMobile,
  }) => {
    await disableWebGL(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(sceneBox(page)).toHaveAttribute("data-tier", "static");
    await expect(sceneBox(page)).toHaveAttribute("data-scene", "poster");
    await expect(poster(page)).toBeVisible();
    await expect(page.locator("canvas")).toHaveCount(0);
    expect(await threeLoaded(page)).toBeNull();

    await expect(constellationLinks(page)).toHaveText(TITLES);
    for (const [index, slug] of SLUGS.entries()) {
      await expect(constellationLinks(page).nth(index)).toHaveAttribute(
        "href",
        `/projects/${slug}`,
      );
    }

    // The poster's nodes take a click or a tap too.
    const { x, y } = await nodeCenter(page, "emma");
    if (isMobile) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
    await expect(page).toHaveURL(/\/projects\/emma$/);
  });

  test.describe("with JavaScript off", () => {
    test.use({ javaScriptEnabled: false });

    test("the hero is complete: headline, actions, poster and project links", async ({ page }) => {
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByRole("link", { name: "Explore selected work" })).toBeVisible();
      await expect(poster(page)).toBeVisible();
      await expect(constellationLinks(page)).toHaveText(TITLES);
      await expect(page.locator("canvas")).toHaveCount(0);
    });
  });

  test("a 360 px screen keeps the static constellation, even with a GPU", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 760 });
    await reportHardwareGpu(page);
    await page.goto("/");
    await expect(sceneBox(page)).toHaveAttribute("data-tier", "static");
    expect(await threeLoaded(page)).toBeNull();
  });

  test("keyboard: tabbing into the constellation previews a project, and Enter opens it", async ({
    page,
    isMobile,
  }) => {
    await disableWebGL(page);
    await page.goto("/");
    // From the hero's last action, the next stop is the first project in the constellation.
    await page
      .locator("section[aria-labelledby='hero-heading']")
      .getByRole("link", { name: /résumé/i })
      .focus();
    await page.keyboard.press("Tab");
    const first = constellationLinks(page).first();
    await expect(first).toBeFocused();
    expect(
      await first.evaluate((element) => getComputedStyle(element).outlineStyle),
      "the focused link shows a focus ring",
    ).toBe("solid");
    await expect(page.locator(`[data-node="${SLUGS[0]}"]`)).toHaveAttribute("data-active", "true");

    const preview = page.getByTestId("constellation-preview");
    if (!isMobile) {
      await expect(preview).toContainText(TITLES[0]!);
      await expect(
        preview.getByRole("link", { name: `View case study for ${TITLES[0]}` }),
      ).toHaveAttribute("href", `/projects/${SLUGS[0]}`);
    }

    await page.keyboard.press("Tab");
    await expect(constellationLinks(page).nth(1)).toBeFocused();
    await expect(page.locator(`[data-node="${SLUGS[1]}"]`)).toHaveAttribute("data-active", "true");
    await expect(page.locator(`[data-node="${SLUGS[0]}"]`)).toHaveAttribute("data-active", "false");
    if (!isMobile) await expect(preview).toContainText(TITLES[1]!);

    await page.keyboard.press("Escape");
    await expect(page.locator(`[data-node="${SLUGS[1]}"]`)).toHaveAttribute("data-active", "false");

    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(new RegExp(`/projects/${SLUGS[1]}$`));
  });

  test("the 3D code loads only on the landing page", async ({ page }) => {
    await reportHardwareGpu(page);
    for (const path of ["/projects", `/projects/${SLUGS[1]}`, "/about"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      expect(await threeLoaded(page), path).toBeNull();
    }
  });
});

test.describe("with the 3D scene", () => {
  test("the scene loads after the hero text and maps each node to its case study", async ({
    page,
    isMobile,
  }) => {
    test.slow();
    await reportHardwareGpu(page);
    await page.goto("/");
    // Server-rendered: none of this waits for the scene's code.
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: "Explore selected work" })).toBeVisible();
    await expect(sceneBox(page)).toHaveAttribute("data-scene", "live", { timeout: SCENE_TIMEOUT });
    await expect(sceneBox(page)).toHaveAttribute("data-tier", isMobile ? "compact" : "full");
    await expect(sceneBox(page).locator("canvas")).toBeVisible();
    expect(await threeLoaded(page)).not.toBeNull();

    if (isMobile) {
      // No hover on touch screens: a tap on a node opens its case study.
      const { x, y } = await nodeCenter(page, "iris");
      await page.touchscreen.tap(x, y);
      await expect(page).toHaveURL(/\/projects\/iris$/);
      return;
    }

    // Pointing at each node previews that project, with its case-study link.
    const preview = page.getByTestId("constellation-preview");
    for (const [index, slug] of SLUGS.entries()) {
      const { x, y } = await nodeCenter(page, slug);
      await page.mouse.move(x, y);
      await expect(page.locator(`[data-node="${slug}"]`)).toHaveAttribute("data-active", "true");
      await expect(
        preview.getByRole("link", { name: `View case study for ${TITLES[index]}` }),
      ).toHaveAttribute("href", `/projects/${slug}`);
    }

    // Clicking a node opens its case study.
    const { x, y } = await nodeCenter(page, "koyalai");
    await page.mouse.click(x, y);
    await expect(page).toHaveURL(/\/projects\/koyalai$/);
  });

  test("a lost WebGL context hands back to the poster, and the scene returns", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "Once is enough.");
    await openLiveScene(page);
    await expect(poster(page).locator("..")).toHaveCSS("opacity", "0");

    await page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>("[data-scene] canvas")!;
      const extension = canvas.getContext("webgl2")!.getExtension("WEBGL_lose_context")!;
      (window as unknown as { lostContext: WEBGL_lose_context }).lostContext = extension;
      extension.loseContext();
    });
    await expect(sceneBox(page)).toHaveAttribute("data-scene", "lost");
    await expect(poster(page).locator("..")).toHaveCSS("opacity", "1");
    await expect(constellationLinks(page)).toHaveCount(SLUGS.length);

    await page.evaluate(() =>
      (window as unknown as { lostContext: WEBGL_lose_context }).lostContext.restoreContext(),
    );
    await expect(sceneBox(page)).toHaveAttribute("data-scene", "live");
    await expect(poster(page).locator("..")).toHaveCSS("opacity", "0");
  });

  test("the scene fades and shrinks as the hero scrolls away", async ({ page, isMobile }) => {
    test.skip(isMobile, "Once is enough.");
    await openLiveScene(page);
    const stage = sceneBox(page).locator("> div").first();
    const canvas = sceneBox(page).locator("canvas");
    const size = () => canvas.evaluate((element: HTMLCanvasElement) => element.width);
    const width = await size();
    await page.mouse.wheel(0, 450);
    await expect
      .poll(async () =>
        Number(await stage.evaluate((element) => getComputedStyle(element).opacity)),
      )
      .toBeLessThan(0.9);
    // The shrink happens inside the scene: the canvas keeps its drawing buffer.
    expect(await size()).toBe(width);
  });

  test.describe("with reduced motion", () => {
    test.use({ reducedMotion: "reduce" });

    test("the scene holds still and ignores scrolling", async ({ page, isMobile }) => {
      test.skip(isMobile, "Once is enough.");
      await openLiveScene(page);
      await expect(sceneBox(page)).toHaveAttribute("data-motion", "reduced");
      const stage = sceneBox(page).locator("> div").first();
      await page.mouse.wheel(0, 450);
      // Give a scroll-linked fade time to show itself, if there were one.
      await page.waitForTimeout(1000);
      expect(await stage.evaluate((element) => getComputedStyle(element).opacity)).toBe("1");
    });
  });
});
