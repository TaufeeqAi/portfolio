"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import {
  confirmEnrollment,
  startEnrollment,
  verifyCode,
  type Enrollment,
} from "@/app/admin/two-factor/actions";
import type { ActionResult } from "@/lib/admin/result";
import { runAction } from "./run-action";
import { buttonClass, fieldClass } from "./styles";

/** The 6-digit code box shared by setup and sign-in. Errors are shown inline. */
function CodeForm({
  action,
  submitLabel,
}: {
  action: (form: FormData) => Promise<ActionResult>;
  submitLabel: string;
}) {
  const id = useId();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    startTransition(async () => {
      // Success redirects to the dashboard, so only a failure comes back.
      const result = await runAction(() => action(data));
      if (!result.ok) setError(result.message);
    });
  }

  return (
    <form onSubmit={submit} noValidate className="mt-6 grid gap-5">
      <div>
        <label htmlFor={id} className="text-sm font-medium">
          6-digit code
        </label>
        <input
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
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-danger text-sm">
          {error}
        </p>
      ) : null}
      <button type="submit" disabled={pending} className={buttonClass("primary")}>
        {pending ? "Checking…" : submitLabel}
      </button>
    </form>
  );
}

export function VerifyCodeForm() {
  return <CodeForm action={verifyCode} submitLabel="Verify" />;
}

/** The secret in groups of four, easier to type into an app by hand. */
function groupKey(secret: string): string {
  return secret.match(/.{1,4}/g)?.join(" ") ?? secret;
}

/**
 * One-time setup: the server starts an enrolment and returns a QR code; the
 * owner scans it and confirms with the first code, which also completes this
 * sign-in.
 */
export function EnrollAuthenticator() {
  const [enrollment, setEnrollment] = useState<Extract<Enrollment, { ok: true }> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function start() {
    startTransition(async () => {
      try {
        const result = await startEnrollment();
        if (result.ok) {
          setEnrollment(result);
          setError(null);
        } else setError(result.message);
      } catch {
        setError("Setup couldn't start. Check your connection and try again.");
      }
    });
  }

  if (!enrollment) {
    return (
      <div className="mt-6 grid gap-4">
        <button type="button" onClick={start} disabled={pending} className={buttonClass("primary")}>
          {pending ? "Starting…" : "Set up an authenticator app"}
        </button>
        {error ? (
          <p role="alert" className="text-danger text-sm">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="mt-6">
      <ol className="text-text-muted list-decimal space-y-2 pl-5 text-sm">
        <li>
          Open an authenticator app (1Password, Google Authenticator, Microsoft Authenticator…).
        </li>
        <li>Scan this QR code to add the account.</li>
        <li>Enter the 6-digit code the app shows.</li>
      </ol>
      {/* A data URL from the auth server: next/image adds nothing for an inline SVG. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={enrollment.qrCode}
        alt="QR code that adds this account to an authenticator app"
        width={192}
        height={192}
        className="mt-5 size-48 rounded-[var(--radius-control)] bg-white p-2"
      />
      <details className="mt-4 text-sm">
        <summary className="text-text-muted hover:text-text min-h-11 cursor-pointer py-2">
          Can&apos;t scan it? Enter this key instead
        </summary>
        <code
          data-testid="totp-secret"
          className="border-border bg-bg-soft mt-2 block rounded-[var(--radius-control)] border p-3 font-mono text-sm tracking-wider break-all"
        >
          {groupKey(enrollment.secret)}
        </code>
      </details>
      <CodeForm
        action={confirmEnrollment.bind(null, enrollment.factorId)}
        submitLabel="Verify and finish setup"
      />
    </div>
  );
}
