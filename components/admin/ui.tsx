import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

/** Page frame shared by every admin screen. */
export function AdminMain({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <main
      id="main"
      className={cn("mx-auto w-full max-w-[1100px] px-5 py-8 md:px-8 lg:py-10", className)}
    >
      {children}
    </main>
  );
}

export function AdminPageHeader({
  title,
  description,
  above,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  /** Breadcrumb or status line above the heading. */
  above?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="border-border flex flex-wrap items-end justify-between gap-x-6 gap-y-4 border-b pb-6">
      <div className="min-w-0">
        {above}
        <h1 className="mt-2 text-3xl font-semibold break-words">{title}</h1>
        {description ? (
          <div className="text-text-muted mt-2 max-w-[68ch] text-[0.9375rem]">{description}</div>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-3">{actions}</div> : null}
    </header>
  );
}

/** A titled block inside an admin page. */
export function AdminSection({
  title,
  description,
  children,
  actions,
  className,
  id,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section
      aria-labelledby={id ? `${id}-heading` : undefined}
      className={cn(
        "border-border bg-surface rounded-[var(--radius-card)] border p-5 md:p-6",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={id ? `${id}-heading` : undefined} className="text-xl font-semibold">
            {title}
          </h2>
          {description ? (
            <div className="text-text-subtle mt-1 max-w-[68ch] text-sm">{description}</div>
          ) : null}
        </div>
        {actions}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

const BADGE_STYLES = {
  published: "border-accent/40 text-accent",
  visible: "border-accent/40 text-accent",
  draft: "border-secondary/40 text-secondary",
  hidden: "border-border text-text-subtle",
  archived: "border-border text-text-subtle",
  "in use": "border-secondary/40 text-secondary",
  unused: "border-border text-text-subtle",
  on: "border-accent/40 text-accent",
  off: "border-border text-text-subtle",
  unread: "border-accent/40 text-accent",
  read: "border-border text-text-subtle",
} as const;

export type BadgeKind = keyof typeof BADGE_STYLES;

/** Status badge (spec §15): draft · published · archived, visible/hidden, on/off, and unread/read. */
export function StatusBadge({ status, className }: { status: BadgeKind; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[0.6875rem] tracking-[0.08em] uppercase",
        BADGE_STYLES[status],
        className,
      )}
    >
      {status}
    </span>
  );
}

function Bar({ className }: { className?: string }) {
  return (
    <div className={cn("bg-surface-raised rounded-md motion-safe:animate-pulse", className)} />
  );
}

/** Loading state for admin pages (IA §3: skeleton tables). */
export function AdminSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div>
      <p role="status" className="sr-only">
        Loading…
      </p>
      <div aria-hidden="true" className="space-y-6">
        <div className="border-border space-y-3 border-b pb-6">
          <Bar className="h-4 w-24" />
          <Bar className="h-9 w-64" />
        </div>
        <div className="border-border rounded-[var(--radius-card)] border">
          {Array.from({ length: rows }, (_, index) => (
            <div
              key={index}
              className="border-border flex items-center gap-4 border-b p-4 last:border-b-0"
            >
              <Bar className="h-5 w-1/3" />
              <Bar className="h-5 w-16" />
              <Bar className="ml-auto h-8 w-24" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Empty list state with an optional call to action (IA §3). */
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="border-border rounded-[var(--radius-card)] border border-dashed p-8 text-center">
      <p className="font-medium">{title}</p>
      {children ? <div className="text-text-muted mt-2 text-sm">{children}</div> : null}
    </div>
  );
}

/** Date and time for the inbox, e.g. "7 Dec 2026, 14:32 UTC". */
export function formatAdminDateTime(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  const time = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(date);
  return `${formatAdminDate(value)}, ${time} UTC`;
}

/** Short date for admin lists, e.g. "7 Dec 2026". */
export function formatAdminDate(value: string | null): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}
