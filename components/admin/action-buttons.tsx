"use client";

import { useTransition, type ReactNode } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import type { ActionResult } from "@/lib/admin/result";
import { runAction } from "./run-action";
import { buttonClass, iconButtonClass, type ButtonVariant } from "./styles";
import { toast } from "./toaster";

/** A reversible one-click action (restore, show, hide): no dialog, waits for the server. */
export function ActionButton({
  action,
  children,
  pendingLabel = "Working…",
  variant = "secondary",
  className,
}: {
  action: () => Promise<ActionResult>;
  children: ReactNode;
  pendingLabel?: string;
  variant?: ButtonVariant;
  className?: string;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await runAction(action);
          if (result.ok) toast.success(result.message);
          else toast.error(result.message);
        })
      }
      className={buttonClass(variant, className)}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}

/**
 * Up/down buttons that move one item in an ordered list. The whole new order is
 * sent, so the server saves exactly what the owner sees. Keyboard friendly: the
 * row keeps its key, so focus stays on the button that moved it.
 */
export function MoveButtons({
  ids,
  index,
  label,
  action,
}: {
  ids: string[];
  index: number;
  label: string;
  action: (orderedIds: string[]) => Promise<ActionResult>;
}) {
  const [pending, startTransition] = useTransition();

  function move(offset: -1 | 1) {
    const target = index + offset;
    if (target < 0 || target >= ids.length) return;
    const next = [...ids];
    [next[index], next[target]] = [next[target]!, next[index]!];
    startTransition(async () => {
      const result = await runAction(() => action(next));
      if (result.ok) toast.success(`Moved “${label}” ${offset < 0 ? "up" : "down"}.`);
      else toast.error(result.message);
    });
  }

  return (
    <div className="flex gap-1">
      <button
        type="button"
        onClick={() => move(-1)}
        disabled={pending || index === 0}
        aria-label={`Move “${label}” up`}
        className={iconButtonClass}
      >
        <ArrowUp aria-hidden="true" className="size-4" />
      </button>
      <button
        type="button"
        onClick={() => move(1)}
        disabled={pending || index === ids.length - 1}
        aria-label={`Move “${label}” down`}
        className={iconButtonClass}
      >
        <ArrowDown aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}
