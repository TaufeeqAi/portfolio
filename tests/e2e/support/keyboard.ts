import { expect, type Locator, type Page } from "@playwright/test";

/**
 * Presses Tab until `target` has focus, the way a keyboard user gets there.
 * Fails when it isn't reached, so a control that left the tab order is caught.
 */
export async function tabTo(page: Page, target: Locator, limit = 120): Promise<void> {
  const isFocused = () => target.evaluate((element) => element === document.activeElement);
  for (let press = 0; press < limit; press += 1) {
    await page.keyboard.press("Tab");
    if (await isFocused()) return;
  }
  expect(false, `Tab never reached ${target}`).toBe(true);
}

export type TabStop = { name: string; ring: boolean; covered: boolean };

/**
 * Tabs through the whole page from the top and describes each stop: whether it
 * draws a focus ring, and whether something else (a sticky header or save bar)
 * hides it completely. Stops when focus leaves the page or comes back to the first stop.
 */
export async function tabStops(page: Page, limit = 200): Promise<TabStop[]> {
  // A part of the page that streams in after the rest (the navigation's current-page
  // mark) replaces what was there: wait for it, or focus could sit in what gets replaced.
  await page.waitForFunction(() => !document.querySelector('template[id^="B:"]'));
  const stops: TabStop[] = [];
  let first: string | null = null;
  for (let press = 0; press < limit; press += 1) {
    await page.keyboard.press("Tab");
    const stop = await page.evaluate(async () => {
      const element = document.activeElement;
      if (!element || element === document.body) return null;
      // Focus scrolls the control into view, sometimes smoothly: wait until it rests.
      let last = NaN;
      for (let frame = 0, still = 0; frame < 90 && still < 4; frame += 1) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        const top = element.getBoundingClientRect().top;
        still = top === last ? still + 1 : 0;
        last = top;
      }
      const label =
        element.getAttribute("aria-label") ?? element.textContent?.trim().slice(0, 50) ?? "";
      const box = element.getBoundingClientRect();
      // The ring is the control's own outline or shadow, or one drawn by its
      // ::before/::after (a card's link stretches its ring over the whole card).
      // A date field's calendar button is a stop inside the field: its ring
      // (globals.css) is drawn by a part of the field that scripts can't inspect.
      const innerButton =
        element instanceof HTMLInputElement &&
        /^(date|time|month|week|datetime-local)$/.test(element.type) &&
        !element.matches(":focus-visible");
      const ring =
        innerButton ||
        [null, "::before", "::after"].some((pseudo) => {
          const style = getComputedStyle(element, pseudo);
          return (
            (style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2) ||
            style.boxShadow !== "none"
          );
        });
      // Covered means entirely hidden (WCAG 2.2 "Focus Not Obscured"): at none of
      // nine points across the control is it, its content or its label on top.
      const shows = (x: number, y: number) => {
        if (x < 0 || y < 0 || x >= window.innerWidth || y >= window.innerHeight) return false;
        const top = document.elementFromPoint(x, y);
        return Boolean(
          top &&
          (element.contains(top) ||
            top.contains(element) ||
            top.closest("label")?.contains(element)),
        );
      };
      const inset = Math.min(4, box.width / 4, box.height / 4);
      const across = [box.left + inset, box.left + box.width / 2, box.right - inset];
      const down = [box.top + inset, box.top + box.height / 2, box.bottom - inset];
      const covered = !across.some((x) => down.some((y) => shows(x, y)));
      return {
        key: `${element.tagName}|${label}|${Math.round(box.left + window.scrollX)}|${Math.round(box.top + window.scrollY)}`,
        name: `<${element.tagName.toLowerCase()}> “${label}”`,
        ring,
        covered,
      };
    });
    if (!stop || stop.key === first) break;
    first ??= stop.key;
    stops.push({ name: stop.name, ring: stop.ring, covered: stop.covered });
  }
  return stops;
}
