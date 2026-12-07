import type { ReactNode } from "react";

/**
 * One row of an admin list that is edited in place: a summary line with its
 * controls (order, visibility, delete), and the edit form behind a native
 * disclosure, so long lists stay scannable and work without extra script.
 */
export function EntryRow({
  title,
  name,
  meta,
  controls,
  editLabel = "Edit",
  children,
}: {
  title: ReactNode;
  /** Plain-text name for the disclosure's accessible label. */
  name: string;
  meta?: ReactNode;
  controls?: ReactNode;
  editLabel?: string;
  children: ReactNode;
}) {
  return (
    <li className="border-border bg-surface border-b p-4 last:border-b-0">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="min-w-0 flex-1 basis-64">
          <p className="font-medium break-words">{title}</p>
          {meta ? <div className="text-text-subtle mt-1 text-sm">{meta}</div> : null}
        </div>
        {controls ? <div className="flex flex-wrap items-center gap-2">{controls}</div> : null}
      </div>
      <details className="mt-2">
        <summary className="text-accent hover:text-focus min-h-11 cursor-pointer py-3 text-sm">
          {editLabel}
          <span className="sr-only"> “{name}”</span>
        </summary>
        <div className="border-border mt-3 border-t pt-5">{children}</div>
      </details>
    </li>
  );
}
