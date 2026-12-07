"use client";

import { useCallback, useId, useMemo, useSyncExternalStore } from "react";
import { Search } from "lucide-react";
import {
  CAPABILITY_GROUPS,
  CAPABILITY_LABELS,
  type CapabilityGroup,
  type ProjectSummary,
} from "@/lib/content/types";
import {
  SORT_OPTIONS,
  applyDirectory,
  describeResults,
  isFiltered,
  parseDirectoryState,
  serializeDirectoryState,
  type DirectoryState,
  type SortKey,
} from "@/lib/projects/directory";
import { cn } from "@/lib/utils/cn";
import { ProjectCard } from "./project-card";

/**
 * The /projects directory. The URL query is the only state, so a filtered view
 * can be shared (IA §2.3). It is read with useSyncExternalStore rather than
 * useSearchParams: the server snapshot is "", so the prerendered HTML contains
 * the full, unfiltered list and the controls instead of a loading fallback.
 */

const CHANGE_EVENT = "project-directory:change";

function subscribe(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

const getSearch = () => window.location.search;
const getServerSearch = () => "";

export function ProjectDirectory({ projects }: { projects: ProjectSummary[] }) {
  const search = useSyncExternalStore(subscribe, getSearch, getServerSearch);
  const state = useMemo(() => parseDirectoryState(search), [search]);
  const results = useMemo(() => applyDirectory(projects, state), [projects, state]);
  const filtered = isFiltered(state);
  const ids = { search: useId(), sort: useId(), results: useId() };

  const update = useCallback((change: Partial<DirectoryState>) => {
    const next = { ...parseDirectoryState(window.location.search), ...change };
    const url = `${window.location.pathname}${serializeDirectoryState(next)}${window.location.hash}`;
    window.history.replaceState(window.history.state, "", url);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  const capabilities = CAPABILITY_GROUPS.filter((group) =>
    projects.some((project) => project.capabilityGroups.includes(group)),
  );

  return (
    <div>
      <div className="border-border bg-surface flex flex-col gap-5 rounded-[var(--radius-card)] border p-5 sm:p-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end">
          <div className="lg:w-80">
            <label
              htmlFor={ids.search}
              className="text-text-subtle mb-2 block font-mono text-xs tracking-[0.14em] uppercase"
            >
              Search
            </label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="text-text-subtle pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2"
              />
              <input
                id={ids.search}
                type="search"
                value={state.q}
                maxLength={100}
                autoComplete="off"
                placeholder="Title, technology, or topic"
                aria-controls={ids.results}
                onChange={(event) => update({ q: event.target.value })}
                className="border-border bg-bg text-text placeholder:text-text-subtle focus-visible:border-accent min-h-11 w-full rounded-[var(--radius-control)] border py-2 pr-3 pl-10 text-[0.9375rem]"
              />
            </div>
          </div>

          <fieldset>
            <legend className="text-text-subtle mb-2 font-mono text-xs tracking-[0.14em] uppercase">
              Capability
            </legend>
            <div className="flex flex-wrap gap-2">
              <FilterChip
                pressed={state.capability === null}
                onClick={() => update({ capability: null })}
              >
                All
              </FilterChip>
              {capabilities.map((group: CapabilityGroup) => (
                <FilterChip
                  key={group}
                  pressed={state.capability === group}
                  onClick={() => update({ capability: state.capability === group ? null : group })}
                >
                  {CAPABILITY_LABELS[group]}
                </FilterChip>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="lg:w-44">
          <label
            htmlFor={ids.sort}
            className="text-text-subtle mb-2 block font-mono text-xs tracking-[0.14em] uppercase"
          >
            Sort
          </label>
          <select
            id={ids.sort}
            value={state.sort}
            aria-controls={ids.results}
            onChange={(event) => update({ sort: event.target.value as SortKey })}
            className="border-border bg-bg text-text focus-visible:border-accent min-h-11 w-full rounded-[var(--radius-control)] border px-3 text-[0.9375rem]"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p role="status" className="text-text-muted mt-8 text-sm">
        {describeResults(results.length, projects.length, filtered)}
      </p>

      {results.length > 0 ? (
        <ul id={ids.results} className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {results.map((project) => (
            <li key={project.slug}>
              <ProjectCard project={project} headingLevel={2} />
            </li>
          ))}
        </ul>
      ) : (
        <div
          id={ids.results}
          className="border-border mt-5 flex flex-col items-start gap-4 rounded-[var(--radius-card)] border border-dashed p-8"
        >
          <p className="text-text">
            {projects.length === 0
              ? "No case studies are published yet."
              : "No projects match these filters."}
          </p>
          {filtered ? (
            <button
              type="button"
              onClick={() => update({ q: "", capability: null })}
              className="border-border hover:bg-surface-raised min-h-11 rounded-full border px-5 text-sm font-medium"
            >
              Clear filters
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}

function FilterChip({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "min-h-11 rounded-[var(--radius-control)] border px-4 text-sm transition-colors duration-[var(--motion-quick)]",
        pressed
          ? "border-accent bg-accent-soft text-text"
          : "border-border text-text-muted hover:text-text hover:bg-surface-raised",
      )}
    >
      {children}
    </button>
  );
}
