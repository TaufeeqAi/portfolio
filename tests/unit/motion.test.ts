import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { INTRO, INTRO_TOTAL_MS, introAt } from "@/lib/motion";
import { CONSTELLATION_SLOTS, frameAim } from "@/lib/projects/constellation";
import { REVEAL_RISE, setUpReveals, unseenItems } from "@/components/motion/reveal";

/**
 * jsdom has no matchMedia. This stand-in answers prefers-reduced-motion from a
 * flag a test can flip, like a visitor changing the setting mid-visit. It must
 * exist before ScrollTrigger registers.
 */
let reduced = false;
const mediaListeners = new Set<() => void>();
function setReducedMotion(value: boolean) {
  reduced = value;
  for (const listener of [...mediaListeners]) listener();
}
window.matchMedia = ((query: string) => ({
  media: query,
  get matches() {
    if (query.includes("no-preference")) return !reduced;
    if (query.includes("reduce")) return reduced;
    return false;
  },
  onchange: null,
  addEventListener: (_type: string, listener: () => void) => mediaListeners.add(listener),
  removeEventListener: (_type: string, listener: () => void) => mediaListeners.delete(listener),
  addListener: (listener: () => void) => mediaListeners.add(listener),
  removeListener: (listener: () => void) => mediaListeners.delete(listener),
  dispatchEvent: () => true,
})) as unknown as typeof window.matchMedia;

// ScrollTrigger restores the scroll position after measuring; jsdom can't scroll.
window.scrollTo = (() => {}) as typeof window.scrollTo;

gsap.registerPlugin(ScrollTrigger);

beforeEach(() => {
  reduced = false;
});

afterEach(() => {
  for (const trigger of ScrollTrigger.getAll()) trigger.kill();
  document.body.innerHTML = "";
});

/** A page whose reveal items sit at these distances from the top of the viewport (768 px tall in jsdom). */
function page(tops: number[]) {
  const scope = document.createElement("div");
  const items = tops.map((top) => {
    const item = document.createElement("section");
    item.setAttribute("data-reveal", "");
    item.innerHTML = `<a href="#x">link at ${top}</a>`;
    item.getBoundingClientRect = () =>
      ({
        top,
        bottom: top + 200,
        left: 0,
        right: 400,
        width: 400,
        height: 200,
        x: 0,
        y: top,
      }) as DOMRect;
    scope.append(item);
    return item;
  });
  document.body.append(scope);
  return { scope, items };
}

const held = (item: HTMLElement) => item.style.opacity === "0";

describe("hero intro", () => {
  it("starts the text at once and the scene in the spec's order", () => {
    expect(INTRO.text).toBe(0);
    expect(INTRO.light).toBe(0);
    expect(INTRO.core).toBeLessThan(INTRO.connectors);
    expect(INTRO.connectors).toBeLessThan(INTRO.nodes);
    expect(INTRO.nodes).toBeLessThan(INTRO.controls);
  });

  it("finishes within its stated length, even with every slot filled", () => {
    const reveal = 650;
    const lastNode = INTRO.nodes + (CONSTELLATION_SLOTS.length - 1) * INTRO.nodeStep + reveal;
    const lastLine = INTRO.text + 5 * INTRO.textStep + reveal;
    expect(Math.max(lastNode, lastLine, INTRO.controls + reveal)).toBeLessThan(INTRO_TOTAL_MS);
  });

  it("hands each part its start as a CSS variable", () => {
    expect(introAt(300)).toEqual({ "--intro-at": 300 });
  });
});

describe("camera aim on a previewed node", () => {
  it("points towards the node's side of the frame, within the pointer's range", () => {
    for (const { position } of CONSTELLATION_SLOTS) {
      const aim = frameAim({ position });
      expect(Math.abs(aim.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(aim.y)).toBeLessThanOrEqual(1);
      expect(Math.sign(aim.x)).toBe(Math.sign(position[0]));
    }
    // The base node sits below the frame's centre, the upper pair above it.
    expect(frameAim(CONSTELLATION_SLOTS[0]!).y).toBeLessThan(0);
    expect(frameAim(CONSTELLATION_SLOTS[1]!).y).toBeGreaterThan(0);
  });
});

describe("scroll reveals", () => {
  it("only counts items that are entirely below the fold and not shown before", () => {
    const { scope, items } = page([100, 700, 768, 2000]);
    const revealed = new WeakSet<Element>([items[3]!]);
    expect(unseenItems(scope, revealed, 768)).toEqual([items[2]]);
  });

  it("holds back only what hasn't been seen, and counts it", () => {
    const { scope, items } = page([100, 700, 900, 2000]);
    const cleanUp = setUpReveals(scope, new WeakSet(), gsap, ScrollTrigger);

    expect(items.map(held)).toEqual([false, false, true, true]);
    expect(items[2]!.style.transform).toContain(`${REVEAL_RISE}px`);
    expect(scope.dataset.revealWaiting).toBe("2");
    expect(ScrollTrigger.getAll()).toHaveLength(2);
    cleanUp();
  });

  it("cleans up completely: no triggers, no styles, no counter", () => {
    const { scope, items } = page([900, 1200]);
    const cleanUp = setUpReveals(scope, new WeakSet(), gsap, ScrollTrigger);
    cleanUp();

    expect(ScrollTrigger.getAll()).toHaveLength(0);
    for (const item of items) {
      expect(item.style.opacity).toBe("");
      expect(item.style.transform).toBe("");
    }
    expect(scope.dataset.revealWaiting).toBeUndefined();
  });

  it("sets up once per run when a kept page is shown again", () => {
    const { scope } = page([900, 1200, 1500]);
    const revealed = new WeakSet<Element>();
    setUpReveals(scope, revealed, gsap, ScrollTrigger)();
    const cleanUp = setUpReveals(scope, revealed, gsap, ScrollTrigger);

    expect(ScrollTrigger.getAll()).toHaveLength(3);
    cleanUp();
    expect(ScrollTrigger.getAll()).toHaveLength(0);
  });

  it("never holds back an item that has already been shown", () => {
    const { scope, items } = page([900, 1200]);
    const revealed = new WeakSet<Element>([items[0]!]);
    const cleanUp = setUpReveals(scope, revealed, gsap, ScrollTrigger);

    expect(items.map(held)).toEqual([false, true]);
    cleanUp();
  });

  it("shows an item at once when keyboard focus reaches it", () => {
    const { scope, items } = page([900, 1200]);
    const revealed = new WeakSet<Element>();
    const cleanUp = setUpReveals(scope, revealed, gsap, ScrollTrigger);

    items[1]!.querySelector("a")!.focus();

    expect(held(items[1]!)).toBe(false);
    expect(items[1]!.style.transform).toBe("");
    expect(revealed.has(items[1]!)).toBe(true);
    expect(held(items[0]!)).toBe(true);
    expect(scope.dataset.revealWaiting).toBe("1");
    cleanUp();
  });

  it("holds nothing back with reduced motion", () => {
    setReducedMotion(true);
    const { scope, items } = page([900, 1200]);
    const cleanUp = setUpReveals(scope, new WeakSet(), gsap, ScrollTrigger);

    expect(items.some(held)).toBe(false);
    expect(ScrollTrigger.getAll()).toHaveLength(0);
    cleanUp();
  });

  it("shows everything that was waiting when reduced motion is turned on", () => {
    const { scope, items } = page([900, 1200]);
    const cleanUp = setUpReveals(scope, new WeakSet(), gsap, ScrollTrigger);
    expect(items.every(held)).toBe(true);

    setReducedMotion(true);

    expect(items.some(held)).toBe(false);
    expect(ScrollTrigger.getAll()).toHaveLength(0);
    cleanUp();
  });
});
