"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { CircleAlert, CircleCheck, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";

/**
 * Admin notifications (spec §15 "Toast"): success and error, dismissed after
 * six seconds, paused while hovered or focused. Any client code can call
 * toast.success() / toast.error(); <Toaster /> in the admin shell shows them.
 */
type Tone = "success" | "error";
type ToastItem = { id: number; tone: Tone; message: string };

const NO_TOASTS: ToastItem[] = [];
let toasts: ToastItem[] = NO_TOASTS;
let nextId = 1;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function show(tone: Tone, message: string) {
  // Keep the newest four; an older one is already announced.
  toasts = [...toasts.slice(-3), { id: nextId++, tone, message }];
  emit();
}

function dismiss(id: number) {
  toasts = toasts.filter((item) => item.id !== id);
  emit();
}

export const toast = {
  success: (message: string) => show("success", message),
  error: (message: string) => show("error", message),
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const AUTO_DISMISS_MS = 6000;

function Toast({ item }: { item: ToastItem }) {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => dismiss(item.id), AUTO_DISMISS_MS);
    return () => window.clearTimeout(timer);
  }, [paused, item.id]);

  const Icon = item.tone === "success" ? CircleCheck : CircleAlert;
  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={cn(
        "bg-surface-raised pointer-events-auto flex items-start gap-3 rounded-[var(--radius-control)] border p-4 text-sm shadow-[0_16px_40px_rgb(0_0_0/0.45)]",
        // Slides up into place as it appears (spec §10 --motion-standard).
        "transition-[opacity,translate] duration-[var(--motion-standard)] ease-[var(--ease-standard)] starting:translate-y-2 starting:opacity-0",
        item.tone === "success" ? "border-accent/40" : "border-danger/50",
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn(
          "mt-0.5 size-4 shrink-0",
          item.tone === "success" ? "text-accent" : "text-danger",
        )}
      />
      <p className="text-text min-w-0 flex-1">{item.message}</p>
      <button
        type="button"
        onClick={() => dismiss(item.id)}
        aria-label="Dismiss notification"
        className="text-text-subtle hover:text-text -m-2 flex size-8 shrink-0 items-center justify-center rounded-md"
      >
        <X aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}

export function Toaster() {
  const items = useSyncExternalStore(
    subscribe,
    () => toasts,
    () => NO_TOASTS,
  );
  return (
    <div className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col gap-3 sm:right-6 sm:left-auto sm:w-96">
      {/* The regions exist before any toast, so screen readers announce what appears in them. */}
      <div role="status" aria-live="polite" className="flex flex-col gap-3">
        {items
          .filter((item) => item.tone === "success")
          .map((item) => (
            <Toast key={item.id} item={item} />
          ))}
      </div>
      <div role="alert" className="flex flex-col gap-3">
        {items
          .filter((item) => item.tone === "error")
          .map((item) => (
            <Toast key={item.id} item={item} />
          ))}
      </div>
    </div>
  );
}
