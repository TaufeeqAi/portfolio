"use client";

import { useId, useLayoutEffect, useRef, useTransition, type ReactNode } from "react";
import type { ActionResult } from "@/lib/admin/result";
import { runAction } from "./run-action";
import { buttonClass, type ButtonVariant } from "./styles";
import { toast } from "./toaster";

/**
 * A button that asks before it acts (spec §15 "Dialog (confirm)"): a native
 * modal <dialog>, so focus is trapped and Esc cancels; Cancel has focus when it
 * opens, and focus returns to the button afterwards. The action only runs after
 * the owner confirms, and the dialog waits for the server's answer.
 */
export function ConfirmAction({
  label,
  title,
  children,
  confirmLabel,
  pendingLabel = "Working…",
  action,
  variant = "danger",
  triggerVariant,
  disabled,
  className,
}: {
  label: ReactNode;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  pendingLabel?: string;
  action: () => Promise<ActionResult>;
  /** Style of the confirm button. */
  variant?: ButtonVariant;
  /** Style of the button that opens the dialog (defaults to the confirm style). */
  triggerVariant?: ButtonVariant;
  disabled?: boolean;
  className?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const bodyId = useId();
  const [pending, startTransition] = useTransition();

  // A modal dialog makes the rest of the page inert: close it whenever this
  // component is hidden (Activity) or unmounted, for example after a redirect.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    return () => dialog?.close();
  }, []);

  function open() {
    dialogRef.current?.showModal();
    cancelRef.current?.focus();
  }

  function confirm() {
    startTransition(async () => {
      const result = await runAction(action);
      dialogRef.current?.close();
      if (result.ok) toast.success(result.message);
      else toast.error(result.message);
    });
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={open}
        disabled={disabled}
        className={buttonClass(triggerVariant ?? variant, className)}
      >
        {label}
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        onClose={() => triggerRef.current?.focus()}
        onCancel={(event) => {
          if (pending) event.preventDefault();
        }}
        className="border-border bg-surface text-text m-auto w-[min(32rem,calc(100vw-2rem))] rounded-[var(--radius-card)] border p-6 shadow-[0_24px_64px_rgb(0_0_0/0.6)] backdrop:bg-black/70"
      >
        <h2 id={titleId} className="text-xl font-semibold">
          {title}
        </h2>
        <div id={bodyId} className="text-text-muted mt-3 space-y-3 text-sm leading-relaxed">
          {children}
        </div>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            ref={cancelRef}
            type="button"
            onClick={() => dialogRef.current?.close()}
            disabled={pending}
            className={buttonClass("secondary")}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={pending}
            className={buttonClass(variant)}
          >
            {pending ? pendingLabel : confirmLabel}
          </button>
        </div>
      </dialog>
    </>
  );
}
