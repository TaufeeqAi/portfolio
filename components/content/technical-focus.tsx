import Link from "next/link";
import type { FocusGroup } from "@/lib/content/types";
import { cn } from "@/lib/utils/cn";
import { numberWord } from "@/lib/utils/number-word";

/**
 * Counts the areas (they're editable, so never a fixed "four"), and promises case
 * studies only when at least one tool links to a published one.
 */
export function focusIntro(groups: FocusGroup[]): string {
  const areas = `${numberWord(groups.length)} ${groups.length === 1 ? "area" : "areas"} I work in`;
  const linked = groups.some((group) => group.tools.some((tool) => tool.projects.length > 0));
  return linked ? `${areas}, and the case studies where each tool is used.` : `${areas}.`;
}

/**
 * Technical focus (IA §4.3): capability groups. Each tool links to the case
 * studies that demonstrate it; no proficiency bars or percentages. `reveal`
 * marks each group for a scroll reveal (components/motion/scroll-reveal.tsx).
 */
export function TechnicalFocus({
  groups,
  headingLevel = 3,
  reveal = false,
  className,
}: {
  groups: FocusGroup[];
  headingLevel?: 2 | 3;
  reveal?: boolean;
  className?: string;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <ul className={cn("grid gap-5 md:grid-cols-2", className)}>
      {groups.map((group) => (
        <li
          key={group.slug}
          data-reveal={reveal ? "" : undefined}
          className="border-border bg-surface rounded-[var(--radius-card)] border p-6 sm:p-7"
        >
          <Heading className="text-[1.35rem] font-semibold">{group.name}</Heading>
          {group.description ? (
            <p className="text-text-muted mt-2 text-[0.9375rem]">{group.description}</p>
          ) : null}
          <dl className="mt-5 divide-y divide-[color:var(--color-border)] text-sm">
            {group.tools.map((tool) => (
              <div
                key={tool.name}
                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5"
              >
                <dt className="text-text font-medium">{tool.name}</dt>
                <dd className="text-text-subtle text-right font-mono text-xs">
                  {tool.projects.length > 0 ? (
                    <>
                      <span className="sr-only">Used in </span>
                      {tool.projects.map((project, index) => (
                        <span key={project.slug}>
                          {index > 0 ? <span aria-hidden="true"> · </span> : null}
                          <Link
                            href={`/projects/${project.slug}`}
                            className="hover:text-accent underline-offset-4 hover:underline"
                          >
                            {project.title}
                          </Link>
                        </span>
                      ))}
                    </>
                  ) : (
                    <span>{tool.context || "—"}</span>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </li>
      ))}
    </ul>
  );
}
