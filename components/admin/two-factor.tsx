"use client";

import { useId, useState, useTransition, type FormEvent, type Ref } from "react";
import { verifyCode } from "@/app/admin/two-factor/actions";
import type { ActionResult } from "@/lib/admin/result";
import { runAction } from "./run-action";
import { buttonClass, fieldClass } from "./styles";

/** The 6-digit code box, with its error underneath. */
export function CodeField({
  id,
  error,
  ref,
}: {
  id: string;
  error: string | null;
  ref?: Ref<HTMLInputElement>;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium">
        6-digit code
      </label>
      <input
        ref={ref}
        id={id}
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9 ]*"
        maxLength={7}
        required
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`${fieldClass} font-mono text-lg tracking-[0.3em]`}
      />
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-danger mt-2 text-sm">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/**
 * A code box and its button. Errors show inline. At sign-in, success redirects,
 * so only a failure comes back; elsewhere `onSuccess` hears about it.
 */
export function CodeForm({
  action,
  submitLabel,
  onSuccess,
}: {
  action: (form: FormData) => Promise<ActionResult>;
  submitLabel: string;
  onSuccess?: (result: ActionResult) => void;
}) {
  const id = useId();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await runAction(() => action(data));
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setError(null);
      onSuccess?.(result);
    });
  }

  return (
    <form onSubmit={submit} noValidate className="mt-6 grid gap-5">
      <CodeField id={id} error={error} />
      <button type="submit" disabled={pending} className={buttonClass("primary")}>
        {pending ? "Checking…" : submitLabel}
      </button>
    </form>
  );
}

/** The second step of signing in while two-step sign-in is on. */
export function VerifyCodeForm() {
  return <CodeForm action={verifyCode} submitLabel="Verify" />;
}
