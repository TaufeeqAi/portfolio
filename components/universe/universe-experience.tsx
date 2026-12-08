"use client";

import { ArrowLeft } from "lucide-react";
import dynamic from "next/dynamic";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from "react";
import {
  CONSTELLATION_FRAME,
  framePercent,
  labelAnchor,
  type ConstellationNode,
} from "@/lib/projects/constellation";
import { selectionHref, type UniverseSelection } from "@/lib/universe/selection";
import {
  staticReasonFor,
  universeTierFor,
  type StaticReason,
  type UniverseTier,
} from "@/lib/universe/tier";
import type { SceneConfig } from "@/lib/universe/types";
import { cn } from "@/lib/utils/cn";
import {
  browserHints,
  SceneBoundary,
  useReducedMotion,
  whenIdle,
} from "@/components/three/scene-support";
import { PipelineDiagram } from "./pipeline-diagram";
import { OverviewPanel, ProjectPanel, type UniverseEntry } from "./universe-panel";

/**
 * The Systems Universe page (plan §7b), as a progressive enhancement:
 *
 * 1. The server renders the panel and a static picture (the constellation, or
 *    the open project's pipeline diagram) for whatever `?project=&stage=`
 *    asks for. That is the complete experience without JavaScript or WebGL.
 * 2. After hydration a capability check picks a tier. Only a capable device
 *    downloads the scene's code; it fades in over the static picture once its
 *    first complete frame (effects included) is drawn, and hands back if the
 *    graphics context is lost.
 * 3. The panel stays the primary interface throughout: every selection made in
 *    the canvas is mirrored there, and every selection made there drives the
 *    canvas. Selections update the URL with history.replaceState, so a link can
 *    be shared and Back leaves the universe.
 */

const UniverseScene = dynamic(() => import("./universe-scene"), { ssr: false });

type SceneMode = "loading" | "live" | "lost";
type OpenEntry = UniverseEntry & { config: SceneConfig };

/** After this many lost contexts the page keeps the diagrams for the rest of the visit. */
const MAX_CONTEXT_LOSSES = 2;
const PREFERENCE_KEY = "universe-3d";

function storedPreference(): "on" | "off" {
  try {
    return window.localStorage.getItem(PREFERENCE_KEY) === "off" ? "off" : "on";
  } catch {
    return "on";
  }
}

function storePreference(value: "on" | "off") {
  try {
    window.localStorage.setItem(PREFERENCE_KEY, value);
  } catch {
    // Storage blocked (private mode, a strict policy): the choice lasts this visit.
  }
}

const NOTES: Record<StaticReason | "off" | "failed" | "lost", string> = {
  "save-data": "3D off to save data. Showing diagrams.",
  "low-end": "3D unavailable on this device. Showing diagrams.",
  "no-webgl": "3D unavailable: no hardware graphics. Showing diagrams.",
  off: "3D is off. Showing diagrams.",
  failed: "3D unavailable: it couldn’t start. Showing diagrams.",
  lost: "3D paused: the graphics were reset. Showing diagrams.",
};

function isPlainClick(event: MouseEvent) {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

export function UniverseExperience({
  projects,
  nodes,
  initial,
  poster,
  basePath = "/universe",
  exitHref = "/",
  badge,
}: {
  projects: UniverseEntry[];
  nodes: ConstellationNode[];
  initial: UniverseSelection;
  /** The static constellation, rendered on the server. */
  poster: ReactNode;
  /** This page's path, for selection URLs (the admin's 3D preview has its own). */
  basePath?: string;
  /** Where Exit goes when there is no page to go back to. */
  exitHref?: string;
  /** A short label beside the title, e.g. for the admin preview. */
  badge?: string;
}) {
  const reducedMotion = useReducedMotion();
  const [selection, setSelection] = useState<UniverseSelection>(initial);
  const [preview, setPreview] = useState<string | null>(null);
  const [hoverStage, setHoverStage] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [checked, setChecked] = useState(false);
  const [tier, setTier] = useState<UniverseTier | null>(null);
  const [reason, setReason] = useState<StaticReason | null>(null);
  const [off, setOff] = useState(false);
  const [mode, setMode] = useState<SceneMode>("loading");
  const [failed, setFailed] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const exitLink = useRef<HTMLAnchorElement>(null);
  const pendingFocus = useRef<{ heading: true } | { project: string } | null>(null);
  const contextLosses = useRef(0);

  const bySlug = useMemo(
    () => new Map(projects.map((project) => [project.slug, project])),
    [projects],
  );
  const pipelines = useMemo(
    () =>
      projects.flatMap((project) =>
        project.config ? [{ slug: project.slug, config: project.config }] : [],
      ),
    [projects],
  );

  // Decide, once the page is idle, whether this device gets the 3D scene. The
  // visitor came for it, so the wait is short; the panel works meanwhile.
  useEffect(
    () =>
      whenIdle(() => {
        const hints = browserHints();
        setReason(staticReasonFor(hints));
        setTier(universeTierFor(hints));
        setOff(storedPreference() === "off");
        setChecked(true);
      }, 400),
    [],
  );

  // ── Selection ─────────────────────────────────────────────────────────────
  const commit = useCallback(
    (next: UniverseSelection) => {
      setSelection(next);
      window.history.replaceState(null, "", selectionHref(next, basePath));
    },
    [basePath],
  );

  const open = useCallback(
    (slug: string) => {
      const project = bySlug.get(slug);
      if (!project?.config) return false;
      pendingFocus.current = { heading: true };
      commit({ project: slug, stage: null });
      setPreview(null);
      setHoverStage(null);
      setAnnouncement(
        `${project.title}: architecture unfolded, ${project.config.stages.length} stages.`,
      );
      return true;
    },
    [bySlug, commit],
  );

  const close = useCallback(() => {
    if (selection.project) pendingFocus.current = { project: selection.project };
    commit({ project: null, stage: null });
    setHoverStage(null);
    setAnnouncement("Back to all systems.");
    return true;
  }, [selection.project, commit]);

  const focusStage = useCallback(
    (id: string | null) => {
      const project = selection.project ? bySlug.get(selection.project) : undefined;
      if (!project?.config) return false;
      commit({ project: project.slug, stage: id });
      const index = id ? project.config.stages.findIndex((item) => item.id === id) : -1;
      const item = project.config.stages[index];
      if (item) {
        setAnnouncement(
          `Stage ${index + 1} of ${project.config.stages.length}: ${item.label}. ${item.description}`,
        );
      }
      return true;
    },
    [selection.project, bySlug, commit],
  );

  // Focus is never lost when the panel swaps views: opening a system moves it to
  // the system's heading; going back returns it to that system in the list.
  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    pendingFocus.current = null;
    if ("heading" in target) {
      heading.current?.focus();
      return;
    }
    panel.current
      ?.querySelector<HTMLElement>(`[data-project-button="${CSS.escape(target.project)}"]`)
      ?.focus();
  }, [selection.project]);

  // Esc collapses an unfolded system; a second Esc goes to Exit (plan §7b.1).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (selection.project) {
        event.preventDefault();
        close();
      } else {
        exitLink.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [selection.project, close]);

  // Exit returns to the page the visitor came from, or home.
  const exit = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!isPlainClick(event)) return;
    const navigation = (window as Window & { navigation?: { canGoBack?: boolean } }).navigation;
    const cameFromHere =
      document.referrer.startsWith(`${window.location.origin}/`) && window.history.length > 1;
    if (!(navigation?.canGoBack ?? cameFromHere)) return;
    event.preventDefault();
    window.history.back();
  };

  // ── Scene callbacks ──────────────────────────────────────────────────────
  const handleReady = useCallback(() => setMode("live"), []);
  const handleLost = useCallback(() => {
    contextLosses.current += 1;
    if (contextLosses.current > MAX_CONTEXT_LOSSES) setFailed(true);
    setMode("lost");
  }, []);
  const handleRestored = useCallback(() => setMode("live"), []);
  const handleFailure = useCallback(() => setFailed(true), []);
  const handleStepDown = useCallback(() => setTier("reduced"), []);
  const hoverNode = useCallback(
    (slug: string | null) => {
      if (!selection.project) setPreview(slug);
    },
    [selection.project],
  );
  const selectNode = useCallback(
    (slug: string) => {
      if (open(slug)) return;
      const project = bySlug.get(slug);
      if (!project) return;
      setPreview(slug);
      setAnnouncement(
        `${project.title}: its architecture isn’t in the universe yet. Its case study is linked in the list.`,
      );
    },
    [open, bySlug],
  );
  const selectStage = useCallback((id: string) => void focusStage(id), [focusStage]);
  const background = useCallback(() => {
    if (selection.stage) focusStage(null);
  }, [selection.stage, focusStage]);

  const toggle3d = () => {
    const next = !off;
    setOff(next);
    storePreference(next ? "off" : "on");
    if (!next) {
      contextLosses.current = 0;
      setFailed(false);
      setMode("loading");
    }
  };

  const project = selection.project ? bySlug.get(selection.project) : undefined;
  const opened = project?.config ? (project as OpenEntry) : undefined;
  const showScene = checked && tier !== null && !off && !failed;
  const live = showScene && mode === "live";
  let note = "";
  if (checked) {
    if (tier === null) note = NOTES[reason ?? "no-webgl"];
    else if (off) note = NOTES.off;
    else if (failed) note = NOTES.failed;
    else if (mode === "lost") note = NOTES.lost;
    else if (mode === "loading") note = "Loading 3D…";
  }

  return (
    <div
      data-testid="universe"
      data-scene={!checked ? "pending" : showScene ? mode : "static"}
      data-tier={!checked ? "pending" : showScene ? tier : "static"}
      data-motion={reducedMotion ? "reduced" : "full"}
      className="relative isolate h-dvh min-h-[30rem] w-full overflow-hidden"
    >
      <div aria-hidden="true" className="universe-haze absolute inset-0" />

      {/* The static picture: the whole visual without JavaScript or WebGL, and underneath the scene while it loads. */}
      <div
        className={cn(
          "absolute inset-x-0 top-16 bottom-[44dvh] transition-opacity duration-[var(--motion-reveal)] ease-[var(--ease-standard)] lg:right-[26rem] lg:bottom-0",
          live ? "opacity-0" : "opacity-100",
        )}
      >
        {opened ? (
          <PipelineDiagram
            config={opened.config}
            title={opened.title}
            focused={selection.stage}
            className="absolute inset-0 p-4 sm:p-8"
          />
        ) : (
          <StaticOverview nodes={nodes} poster={poster} preview={preview} />
        )}
      </div>

      {showScene ? (
        <div
          className={cn(
            "absolute inset-0 transition-opacity duration-[var(--motion-reveal)] ease-[var(--ease-standard)]",
            live ? "opacity-100" : "pointer-events-none opacity-0",
          )}
        >
          <SceneBoundary onError={handleFailure}>
            <UniverseScene
              nodes={nodes}
              pipelines={pipelines}
              tier={tier}
              reducedMotion={reducedMotion}
              project={selection.project}
              stage={selection.stage}
              preview={preview}
              hoverStage={hoverStage}
              panel={panel}
              onReady={handleReady}
              onContextLost={handleLost}
              onContextRestored={handleRestored}
              onStepDown={handleStepDown}
              onHoverNode={hoverNode}
              onSelectNode={selectNode}
              onHoverStage={setHoverStage}
              onSelectStage={selectStage}
              onBackground={background}
            />
          </SceneBoundary>
        </div>
      ) : null}

      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex h-16 items-center gap-3 px-4 sm:gap-4 sm:px-6">
        <a
          ref={exitLink}
          href={exitHref}
          onClick={exit}
          className="border-border bg-bg/70 text-text hover:bg-surface-raised pointer-events-auto inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium backdrop-blur-md transition-colors duration-[var(--motion-quick)]"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Exit
        </a>
        <h1 className="text-text-subtle sr-only font-mono text-xs tracking-[0.18em] uppercase sm:not-sr-only">
          Systems Universe
        </h1>
        {badge ? (
          <span className="border-secondary/40 bg-secondary/10 text-text shrink-0 rounded-full border px-3 py-1 text-xs">
            {badge}
          </span>
        ) : null}
        <p
          role="status"
          className="text-text-subtle ml-auto line-clamp-2 min-w-0 text-right text-xs leading-snug"
        >
          {note}
        </p>
        {checked && tier !== null ? (
          <button
            type="button"
            onClick={toggle3d}
            aria-pressed={!off}
            className="border-border bg-bg/70 text-text-muted hover:text-text aria-pressed:text-text pointer-events-auto inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 font-mono text-xs tracking-[0.08em] backdrop-blur-md transition-colors duration-[var(--motion-quick)]"
          >
            <span
              aria-hidden="true"
              className={cn("size-1.5 rounded-full", off ? "bg-text-subtle" : "bg-accent")}
            />
            3D
          </button>
        ) : null}
      </div>

      <aside
        ref={panel}
        aria-label={opened ? `${opened.title} architecture` : "Systems"}
        className="border-border bg-surface/85 absolute inset-x-0 bottom-0 z-10 flex h-[44dvh] flex-col rounded-t-[var(--radius-card)] border-t backdrop-blur-md lg:inset-x-auto lg:top-20 lg:right-4 lg:bottom-4 lg:h-auto lg:w-[24rem] lg:rounded-[var(--radius-card)] lg:border"
      >
        {opened ? (
          <ProjectPanel
            project={opened}
            stage={selection.stage}
            hoverStage={hoverStage}
            heading={heading}
            basePath={basePath}
            onClose={close}
            onStage={focusStage}
            onPreviewStage={setHoverStage}
          />
        ) : (
          <OverviewPanel
            projects={projects}
            preview={preview}
            basePath={basePath}
            onOpen={open}
            onPreview={setPreview}
          />
        )}
      </aside>

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}

/** The constellation poster with its labels: the overview without the scene. */
function StaticOverview({
  nodes,
  poster,
  preview,
}: {
  nodes: ConstellationNode[];
  poster: ReactNode;
  preview: string | null;
}) {
  const style = {
    "--frame-aspect": CONSTELLATION_FRAME.width / CONSTELLATION_FRAME.height,
  } as CSSProperties;
  return (
    <div className="constellation-box absolute inset-0" style={style}>
      <div aria-hidden="true" className="constellation-frame constellation-haze" />
      {poster}
      <div aria-hidden="true" className="constellation-frame">
        {nodes.map((node) => {
          const anchor = labelAnchor(node);
          const label = framePercent(anchor.x, anchor.y);
          const active = node.slug === preview;
          return (
            <span
              key={node.slug}
              data-active={active}
              data-dimmed={preview !== null && !active}
              className="text-text-muted data-[active=true]:text-text absolute font-mono text-[0.6875rem] tracking-[0.12em] whitespace-nowrap uppercase transition-[color,opacity] duration-[var(--motion-standard)] data-[dimmed=true]:opacity-50"
              style={{
                left: `${label.left}%`,
                top: `${label.top}%`,
                translate: node.labelSide === "above" ? "-50% -100%" : "-50% 0",
              }}
            >
              {node.label}
            </span>
          );
        })}
      </div>
    </div>
  );
}
