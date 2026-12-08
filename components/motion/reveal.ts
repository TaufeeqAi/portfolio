import type gsapCore from "gsap";
import type { ScrollTrigger as ScrollTriggerClass } from "gsap/ScrollTrigger";

type Gsap = typeof gsapCore;
type ScrollTriggerStatic = typeof ScrollTriggerClass;

/**
 * Section reveals (design spec §10, docs/motion.md). Items marked `data-reveal`
 * fade up into place the first time they scroll into view, and items that enter
 * together follow one another.
 *
 * Content never depends on this to be seen. Items are visible in the HTML; only
 * an item that is still entirely below the fold when this runs is held back, and
 * only until it is about to be seen. One that takes keyboard focus first shows
 * at once. Reduced motion holds nothing back, and turning it on part-way
 * through shows everything that was waiting.
 */

export const REVEAL_SELECTOR = "[data-reveal]";

/** How far an item rises as it fades in, in pixels. */
export const REVEAL_RISE = 24;
/** Spec §10 --motion-reveal (650 ms); items entering together start 80 ms apart. */
const DURATION = 0.65;
const STAGGER = 0.08;
/** An item starts once its top is 8% above the bottom of the viewport (or the page can't scroll further). */
const START = "clamp(top 92%)";
const MOTION_ALLOWED = "(prefers-reduced-motion: no-preference)";

/** Items in `scope` that haven't been seen yet: never revealed, and entirely below the viewport. */
export function unseenItems(
  scope: ParentNode,
  revealed: WeakSet<Element>,
  viewportHeight: number,
): HTMLElement[] {
  return Array.from(scope.querySelectorAll<HTMLElement>(REVEAL_SELECTOR)).filter(
    (item) => !revealed.has(item) && item.getBoundingClientRect().top >= viewportHeight,
  );
}

/** Loads GSAP and ScrollTrigger on demand, so pages without reveals never download them. */
export async function loadScrollTrigger() {
  const [{ gsap }, { ScrollTrigger }] = await Promise.all([
    import("gsap"),
    import("gsap/ScrollTrigger"),
  ]);
  gsap.registerPlugin(ScrollTrigger);
  return { gsap, ScrollTrigger };
}

/**
 * Sets up the reveals in `scope`. `revealed` remembers what has been shown, so
 * running this again (Next.js re-runs effects when it shows a kept page again)
 * never hides an item twice. While items wait, `data-reveal-waiting` on the
 * scope counts them. Returns the cleanup: it removes every trigger and every
 * style this added, leaving the items as the server rendered them.
 */
export function setUpReveals(
  scope: HTMLElement,
  revealed: WeakSet<Element>,
  gsap: Gsap,
  ScrollTrigger: ScrollTriggerStatic,
): () => void {
  const media = gsap.matchMedia();

  media.add(MOTION_ALLOWED, () => {
    const waiting = unseenItems(scope, revealed, window.innerHeight);
    if (waiting.length === 0) return;
    let left = waiting.length;
    const count = (shown: number) => {
      left -= shown;
      scope.dataset.revealWaiting = String(left);
    };

    const reveal = (items: Element[]) => {
      const fresh = items.filter((item) => !revealed.has(item));
      for (const item of fresh) revealed.add(item);
      if (fresh.length === 0) return;
      count(fresh.length);
      gsap.to(fresh, {
        opacity: 1,
        y: 0,
        duration: DURATION,
        stagger: STAGGER,
        ease: "power3.out",
        overwrite: true,
        clearProps: "opacity,transform",
      });
    };

    // Keyboard focus outruns the animation: the focused item shows at once,
    // or finishes now if it is already on its way in.
    const showFocused = (event: FocusEvent) => {
      const item = (event.target as Element | null)?.closest?.(REVEAL_SELECTOR);
      if (!item || !waiting.includes(item as HTMLElement)) return;
      if (revealed.has(item)) {
        for (const tween of gsap.getTweensOf(item, true)) tween.progress(1);
        return;
      }
      revealed.add(item);
      count(1);
      gsap.set(item, { opacity: 1, y: 0, clearProps: "opacity,transform" });
    };

    gsap.set(waiting, { opacity: 0, y: REVEAL_RISE });
    count(0);
    ScrollTrigger.batch(waiting, { start: START, once: true, onEnter: reveal });
    scope.addEventListener("focusin", showFocused);
    return () => {
      scope.removeEventListener("focusin", showFocused);
      delete scope.dataset.revealWaiting;
    };
  });

  return () => media.revert();
}
