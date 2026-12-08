"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { whenIdle } from "@/components/three/scene-support";
import { loadScrollTrigger, setUpReveals } from "./reveal";

/**
 * Reveals the `data-reveal` items inside it as they scroll into view
 * (./reveal.ts). It adds no box of its own (`display: contents`), and nothing
 * moves until the page is idle and GSAP has loaded: if GSAP never loads, the
 * content simply stays as rendered.
 */
export function ScrollReveal({ children }: { children: ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);
  // Survives Next.js hiding and showing the page again, so a shown item stays shown.
  const revealed = useRef<WeakSet<Element> | null>(null);

  useEffect(() => {
    const element = scope.current;
    if (!element) return;
    revealed.current ??= new WeakSet();
    const seen = revealed.current;
    let cancelled = false;
    let cleanUp: (() => void) | undefined;
    const cancelIdle = whenIdle(() => {
      loadScrollTrigger()
        .then(({ gsap, ScrollTrigger }) => {
          if (!cancelled) cleanUp = setUpReveals(element, seen, gsap, ScrollTrigger);
        })
        .catch(() => {
          // Without GSAP every item simply stays visible.
        });
    });
    return () => {
      cancelled = true;
      cancelIdle();
      cleanUp?.();
    };
  }, []);

  return (
    <div ref={scope} className="contents">
      {children}
    </div>
  );
}
