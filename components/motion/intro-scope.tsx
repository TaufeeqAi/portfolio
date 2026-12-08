"use client";

import { useEffect, useState, type ReactNode } from "react";
import { INTRO_TOTAL_MS } from "@/lib/motion";

/**
 * The switch for the hero's CSS intro (app/globals.css, docs/motion.md). The
 * server renders it as "play", so the intro starts with the first paint. Once
 * the intro has had time to finish it turns to "done" and stays there: Next.js
 * keeps the home page mounted but hidden after a navigation, and showing it
 * again would otherwise restart every CSS animation in it.
 */
export function IntroScope({ children, className }: { children: ReactNode; className?: string }) {
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (done) return;
    const timer = window.setTimeout(() => setDone(true), INTRO_TOTAL_MS);
    return () => window.clearTimeout(timer);
  }, [done]);

  return (
    <div data-intro={done ? "done" : "play"} className={className}>
      {children}
    </div>
  );
}
