"use client";

import { ArrowRight } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Component,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type FocusEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import {
  CONSTELLATION_FRAME,
  NODE_RADIUS,
  framePercent,
  labelAnchor,
  type ConstellationNode,
} from "@/lib/projects/constellation";
import { PARALLAX, sceneTierFor, type SceneTier } from "@/lib/projects/scene-tier";
import { cn } from "@/lib/utils/cn";
import { numberWord } from "@/lib/utils/number-word";
import type { PointerState } from "./constellation-scene";

/**
 * The hero's Systems Constellation (design spec §6, §7, §11), as a progressive
 * enhancement:
 *
 * 1. The server renders the static poster, the node labels, the project links
 *    and the preview panel. That is the whole experience without JavaScript or
 *    WebGL, and what every visitor sees first.
 * 2. After hydration, when the browser is idle, a capability check decides
 *    whether this device gets the 3D scene and at which tier.
 * 3. Only then is the scene's code (three.js, React Three Fiber, GSAP)
 *    requested. It fades in over the poster once its first frame is drawn, and
 *    hands back to the poster if the WebGL context is lost.
 *
 * Keyboard, touch and screen-reader users reach every project through the HTML
 * links; the canvas only mirrors their hover and focus.
 */

const ConstellationScene = dynamic(() => import("./constellation-scene"), { ssr: false });

type SceneMode = "poster" | "loading" | "live" | "lost";

/** After this many lost contexts the hero keeps the poster for the rest of the visit. */
const MAX_CONTEXT_LOSSES = 2;

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function useReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );
}

/** The renderer behind a hardware-accelerated WebGL 2 context, or null. */
function webglRenderer(): string | null {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    if (!gl) return null;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return renderer;
  } catch {
    return null;
  }
}

function deviceTier(): SceneTier | null {
  const browser = navigator as Navigator & {
    connection?: { saveData?: boolean };
    deviceMemory?: number;
  };
  return sceneTierFor({
    width: window.innerWidth,
    saveData: browser.connection?.saveData === true,
    deviceMemory: browser.deviceMemory,
    cores: browser.hardwareConcurrency || undefined,
    renderer: webglRenderer(),
  });
}

/** If the scene's code fails to load or the canvas throws, the poster simply stays. */
class SceneBoundary extends Component<
  { onError: () => void; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch() {
    this.props.onError();
  }

  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Label and reticle positions, in percentages of the shared frame. */
function nodePlacement(node: ConstellationNode) {
  const [x, y] = node.position;
  const center = framePercent(x, y);
  const anchor = labelAnchor(node);
  const label = framePercent(anchor.x, anchor.y);
  const diameter = ((NODE_RADIUS * node.scale * 2 * 1.32) / CONSTELLATION_FRAME.width) * 100;
  return { center, label, diameter };
}

export function SystemsConstellation({
  nodes,
  poster,
}: {
  nodes: ConstellationNode[];
  poster: ReactNode;
}) {
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const [checked, setChecked] = useState(false);
  const [tier, setTier] = useState<SceneTier | null>(null);
  const [mode, setMode] = useState<SceneMode>("poster");
  const [failed, setFailed] = useState(false);
  const [parallax, setParallax] = useState(0);
  const [preview, setPreview] = useState<string | null>(null);
  const [pointerOnNode, setPointerOnNode] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const pointer = useRef<PointerState>({ x: 0, y: 0, inside: false, movedAt: 0 });
  const pointerInside = useRef(false);
  const focusInside = useRef(false);
  const contextLosses = useRef(0);

  // Decide, once the page is idle, whether this device gets the 3D scene.
  useEffect(() => {
    if (checked || nodes.length === 0) return;
    const start = () => {
      const chosen = deviceTier();
      setChecked(true);
      if (!chosen) return;
      const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
      setParallax(finePointer ? PARALLAX[chosen] : 0);
      setTier(chosen);
      setMode("loading");
    };
    if ("requestIdleCallback" in window) {
      const handle = window.requestIdleCallback(start, { timeout: 2000 });
      return () => window.cancelIdleCallback(handle);
    }
    const handle = setTimeout(start, 300);
    return () => clearTimeout(handle);
  }, [checked, nodes.length]);

  const handleReady = useCallback(() => setMode("live"), []);
  const handleLost = useCallback(() => {
    contextLosses.current += 1;
    if (contextLosses.current > MAX_CONTEXT_LOSSES) setFailed(true);
    setMode("lost");
  }, []);
  const handleRestored = useCallback(() => setMode("live"), []);
  const handleFailure = useCallback(() => {
    setFailed(true);
    setMode("poster");
  }, []);
  const handleHover = useCallback((slug: string | null) => {
    setPointerOnNode(slug !== null);
    if (slug) setPreview(slug);
  }, []);
  const handleActivate = useCallback(
    (slug: string) => {
      const node = nodes.find((item) => item.slug === slug);
      if (!node) return;
      setPreview(slug);
      router.push(node.href);
    },
    [nodes, router],
  );

  // The preview follows the pointer and focus, and stays while either is still
  // inside the constellation, so the panel's link can be reached.
  const leavePointer = () => {
    pointerInside.current = false;
    if (!focusInside.current) setPreview(null);
  };
  const leaveFocus = (event: FocusEvent<HTMLDivElement>) => {
    if (root.current?.contains(event.relatedTarget as Node | null)) return;
    focusInside.current = false;
    if (!pointerInside.current) setPreview(null);
  };

  const trackPointer = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
    const rect = event.currentTarget.getBoundingClientRect();
    pointer.current.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.current.y = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
    pointer.current.inside = true;
    pointer.current.movedAt = performance.now();
  };
  const releasePointer = () => {
    pointer.current.inside = false;
    pointer.current.movedAt = performance.now();
  };

  const live = mode === "live";
  const showScene = tier !== null && !failed;
  const active = nodes.find((node) => node.slug === preview) ?? null;
  const frameStyle = {
    "--frame-aspect": CONSTELLATION_FRAME.width / CONSTELLATION_FRAME.height,
  } as CSSProperties;
  // The labels shrink around the core, as the scene does on the way out.
  const core = framePercent(0, 0);

  return (
    <div
      ref={root}
      onPointerEnter={() => {
        pointerInside.current = true;
      }}
      onPointerLeave={leavePointer}
      onFocus={() => {
        focusInside.current = true;
      }}
      onBlur={leaveFocus}
      onKeyDown={(event) => {
        if (event.key === "Escape") setPreview(null);
      }}
    >
      <div
        ref={box}
        data-scene={showScene ? mode : "poster"}
        data-tier={showScene ? tier : checked || nodes.length === 0 ? "static" : "pending"}
        data-motion={reducedMotion ? "reduced" : "full"}
        onPointerMove={trackPointer}
        onPointerLeave={releasePointer}
        className={cn(
          "constellation-box relative mx-auto h-[clamp(18rem,86vw,21.875rem)] w-full max-w-[680px] md:aspect-[8/5] md:h-auto lg:aspect-[6/5]",
          pointerOnNode && "cursor-pointer",
        )}
        style={frameStyle}
      >
        <div ref={stage} className="absolute inset-0">
          <div aria-hidden="true" className="constellation-frame constellation-haze" />
          <div
            className="absolute inset-0 transition-opacity duration-[var(--motion-reveal)] ease-[var(--ease-standard)]"
            style={{ opacity: live ? 0 : 1 }}
          >
            {poster}
          </div>
          {showScene ? (
            <div
              className="absolute inset-0 transition-opacity duration-[var(--motion-reveal)] ease-[var(--ease-standard)]"
              style={{ opacity: live ? 1 : 0 }}
            >
              <SceneBoundary onError={handleFailure}>
                <ConstellationScene
                  nodes={nodes}
                  tier={tier}
                  reducedMotion={reducedMotion}
                  parallax={parallax}
                  preview={preview}
                  pointer={pointer}
                  box={box}
                  stage={stage}
                  labels={labels}
                  onReady={handleReady}
                  onContextLost={handleLost}
                  onContextRestored={handleRestored}
                  onHover={handleHover}
                  onActivate={handleActivate}
                />
              </SceneBoundary>
            </div>
          ) : null}
          <div
            ref={labels}
            aria-hidden="true"
            className="constellation-frame pointer-events-none"
            style={{ transformOrigin: `${core.left}% ${core.top}%` }}
          >
            {nodes.map((node) => {
              const { center, label, diameter } = nodePlacement(node);
              const selected = node.slug === preview;
              return (
                <div key={node.slug}>
                  {/* The selection reticle. While the poster shows, it is also the node's
                      pointer target; the live scene does its own hit-testing. */}
                  <span
                    data-node={node.slug}
                    data-active={selected}
                    onPointerEnter={(event) => {
                      if (!live && event.pointerType === "mouse") setPreview(node.slug);
                    }}
                    onClick={() => {
                      if (!live) handleActivate(node.slug);
                    }}
                    className={cn(
                      "border-accent/70 absolute aspect-square scale-90 rounded-full border border-dashed opacity-0 transition-[opacity,scale] duration-[var(--motion-standard)] data-[active=true]:scale-100 data-[active=true]:opacity-100",
                      live ? "pointer-events-none" : "pointer-events-auto cursor-pointer",
                    )}
                    style={{
                      left: `${center.left}%`,
                      top: `${center.top}%`,
                      width: `${diameter}%`,
                      translate: "-50% -50%",
                    }}
                  />
                  <span
                    data-active={selected}
                    data-dimmed={preview !== null && !selected}
                    className="text-text-muted data-[active=true]:text-text absolute font-mono text-[0.625rem] tracking-[0.12em] whitespace-nowrap uppercase transition-[color,opacity] duration-[var(--motion-standard)] data-[dimmed=true]:opacity-50 sm:text-[0.6875rem]"
                    style={{
                      left: `${label.left}%`,
                      top: `${label.top}%`,
                      translate: node.labelSide === "above" ? "-50% -100%" : "-50% 0",
                    }}
                  >
                    {node.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {nodes.length > 0 ? (
        <>
          <nav aria-label="Systems in the constellation" className="mt-4">
            <ul className="flex flex-wrap justify-center gap-2">
              {nodes.map((node) => {
                const selected = node.slug === preview;
                return (
                  <li key={node.slug}>
                    <Link
                      href={node.href}
                      data-active={selected}
                      onPointerEnter={(event) => {
                        if (event.pointerType === "mouse") setPreview(node.slug);
                      }}
                      onFocus={() => setPreview(node.slug)}
                      className="border-border text-text-muted hover:text-text hover:border-accent/50 data-[active=true]:border-accent/60 data-[active=true]:text-text inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-control)] border px-3 font-mono text-xs tracking-[0.08em] transition-colors duration-[var(--motion-quick)]"
                    >
                      <span
                        aria-hidden="true"
                        className="border-text-subtle data-[active=true]:bg-accent data-[active=true]:border-accent size-1.5 rounded-full border transition-colors duration-[var(--motion-quick)]"
                        data-active={selected}
                      />
                      {node.title}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* A fixed height: the hero is vertically centred, so a growing panel would nudge the headline. */}
          <div
            data-testid="constellation-preview"
            className="border-border bg-surface/50 mt-4 hidden h-[7.25rem] overflow-hidden rounded-[var(--radius-card)] border px-5 py-4 md:block"
          >
            {active ? (
              <div className="flex h-full items-end justify-between gap-6">
                <div className="min-w-0 flex-1">
                  <p className="text-text-subtle truncate font-mono text-[0.6875rem] tracking-[0.14em] uppercase">
                    {active.category}
                  </p>
                  <p className="font-display text-text mt-1 truncate text-lg leading-tight font-semibold">
                    {active.title}
                  </p>
                  {active.tags.length > 0 ? (
                    <ul aria-label="Technologies" className="mt-2 flex gap-1.5 overflow-hidden">
                      {active.tags.map((tag) => (
                        <li
                          key={tag}
                          className="border-border text-text-muted shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-[0.6875rem]"
                        >
                          {tag}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
                <Link
                  href={active.href}
                  className="text-accent hover:text-text inline-flex min-h-11 shrink-0 items-center gap-1.5 text-sm font-medium transition-colors duration-[var(--motion-quick)]"
                >
                  View case study<span className="sr-only"> for {active.title}</span>
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
              </div>
            ) : (
              <div>
                <p className="text-text-subtle font-mono text-[0.6875rem] tracking-[0.14em] uppercase">
                  Systems constellation
                </p>
                <p className="text-text-muted mt-1.5 max-w-[46ch] text-sm leading-relaxed">
                  {nodes.length === 1 ? "One system" : `${numberWord(nodes.length)} systems`} around
                  one orchestration core. Point at a node, or move through the list, to preview a
                  project.
                </p>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
