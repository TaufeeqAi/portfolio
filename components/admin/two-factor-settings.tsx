"use client";

import { useId, useLayoutEffect, useRef, useState, useTransition, type FormEvent } from "react";
import {
  cancelTwoFactorSetup,
  finishTwoFactorSetup,
  startTwoFactorSetup,
  turnOffTwoFactor,
  type Enrollment,
} from "@/app/admin/(portal)/settings/two-factor-actions";
import { runAction } from "./run-action";
import { buttonClass, dialogClass } from "./styles";
import { toast } from "./toaster";
import { CodeField, CodeForm } from "./two-factor";

/** The secret in groups of four, easier to type into an app by hand. */
function groupKey(secret: string): string {
  return secret.match(/.{1,4}/g)?.join(" ") ?? secret;
}

/**
 * Turns two-step sign-in on: the server starts a setup and returns a QR code;
 * the owner scans it and confirms with the first code. The action refreshes the
 * page, which then shows two-step sign-in as on.
 */
export function TurnOnTwoFactor() {
  const [enrollment, setEnrollment] = useState<Extract<Enrollment, { ok: true }> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function start() {
    startTransition(async () => {
      try {
        const result = await startTwoFactorSetup();
        if (result.ok) {
          setEnrollment(result);
          setError(null);
        } else setError(result.message);
      } catch {
        setError("Setup couldn't start. Check your connection and try again.");
      }
    });
  }

  function cancel() {
    const factorId = enrollment?.factorId;
    setEnrollment(null);
    // Tidies the unfinished setup away; starting again would remove it anyway.
    if (factorId) cancelTwoFactorSetup(factorId).catch(() => undefined);
  }

  if (!enrollment) {
    return (
      <div className="grid gap-3">
        <div>
          <button
            type="button"
            onClick={start}
            disabled={pending}
            className={buttonClass("primary")}
          >
            {pending ? "Starting…" : "Turn on two-step sign-in"}
          </button>
        </div>
        {error ? (
          <p role="alert" className="text-danger text-sm">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="max-w-md">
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
        action={finishTwoFactorSetup.bind(null, enrollment.factorId)}
        submitLabel="Verify and turn on"
        onSuccess={(result) => toast.success(result.message)}
      />
      <button type="button" onClick={cancel} className={buttonClass("quiet", "mt-3 w-full")}>
        Cancel
      </button>
    </div>
  );
}

/**
 * Turns two-step sign-in off once a current code from the app checks out. A
 * native modal <dialog> like ConfirmAction's: Esc and Cancel close it, and a
 * wrong code keeps it open with the error under the box.
 */
export function TurnOffTwoFactor() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const bodyId = useId();
  const fieldId = useId();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // A modal dialog makes the rest of the page inert: close it whenever this
  // component is hidden (Activity) or unmounted, as it is once the page shows "off".
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    return () => dialog?.close();
  }, []);

  function open() {
    setError(null);
    formRef.current?.reset();
    dialogRef.current?.showModal();
    inputRef.current?.focus();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await runAction(() => turnOffTwoFactor(data));
      if (!result.ok) {
        setError(result.message);
        inputRef.current?.select();
        return;
      }
      dialogRef.current?.close();
      toast.success(result.message);
    });
  }

  return (
    <>
      <button ref={triggerRef} type="button" onClick={open} className={buttonClass("secondary")}>
        Turn off…
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        onClose={() => triggerRef.current?.focus()}
        onCancel={(event) => {
          if (pending) event.preventDefault();
        }}
        className={dialogClass}
      >
        <h2 id={titleId} className="text-xl font-semibold">
          Turn off two-step sign-in?
        </h2>
        <p id={bodyId} className="text-text-muted mt-3 text-sm leading-relaxed">
          Your password alone will open the admin. To confirm, enter the code your authenticator app
          shows now.
        </p>
        <form ref={formRef} onSubmit={submit} noValidate className="mt-5 grid gap-6">
          <CodeField id={fieldId} error={error} ref={inputRef} />
          <div className="flex flex-wrap justify-end gap-3">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              disabled={pending}
              className={buttonClass("secondary")}
            >
              Cancel
            </button>
            <button type="submit" disabled={pending} className={buttonClass("danger")}>
              {pending ? "Turning off…" : "Turn off"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
