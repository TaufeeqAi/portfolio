import { cn } from "@/lib/utils/cn";

/** Shared admin control styles (spec §15: control buttons use the 11 px control radius). */
export const fieldClass =
  "mt-2 block w-full rounded-[var(--radius-control)] border border-border bg-surface px-3 py-2.5 text-text placeholder:text-text-subtle aria-[invalid=true]:border-danger disabled:opacity-60";

const buttonBase =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-control)] px-4 text-sm font-medium transition-colors duration-[var(--motion-quick)] disabled:cursor-not-allowed disabled:opacity-60";

export type ButtonVariant = "primary" | "secondary" | "danger" | "quiet";

const buttonVariants: Record<ButtonVariant, string> = {
  primary: "bg-accent text-bg hover:bg-focus",
  secondary: "border border-border text-text hover:bg-surface-raised",
  danger: "border border-danger/50 text-danger hover:bg-danger/10",
  quiet: "text-text-muted hover:text-text hover:bg-surface-raised",
};

export function buttonClass(variant: ButtonVariant = "secondary", className?: string): string {
  return cn(buttonBase, buttonVariants[variant], className);
}

/** Small square icon buttons (reorder arrows, remove). 44 px target on touch. */
export const iconButtonClass =
  "inline-flex size-11 items-center justify-center rounded-[var(--radius-control)] border border-border text-text-muted hover:bg-surface-raised hover:text-text disabled:cursor-not-allowed disabled:opacity-40";

export const cardClass = "rounded-[var(--radius-card)] border border-border bg-surface";

/**
 * A native modal <dialog> (spec §15 "Dialog (confirm)"). It settles in over
 * --motion-quick as it opens, and closes at once: the admin favours speed.
 */
export const dialogClass =
  "border-border bg-surface text-text m-auto w-[min(32rem,calc(100vw-2rem))] rounded-[var(--radius-card)] border p-6 shadow-[0_24px_64px_rgb(0_0_0/0.6)] backdrop:bg-black/70 transition-[opacity,scale] duration-[var(--motion-quick)] ease-[var(--ease-standard)] starting:open:scale-[0.98] starting:open:opacity-0";
