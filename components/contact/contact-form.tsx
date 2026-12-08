"use client";

import {
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { CircleAlert, CircleCheck } from "lucide-react";
import {
  CONTACT_FIELDS,
  CONTACT_LIMITS,
  CONTACT_REASONS,
  contactFieldErrors,
  contactMessageSchema,
  HONEYPOT_FIELD,
  type ContactField,
  type ContactFieldErrors,
  type ContactResponse,
} from "@/lib/contact/schema";
import { cn } from "@/lib/utils/cn";

type Status =
  | { kind: "editing" }
  | { kind: "sending" }
  | { kind: "sent"; name: string; email: string }
  | { kind: "failed"; reason: ReactNode };

const subscribeToNothing = () => () => {};

/**
 * The contact form (spec §15 "Form field", "Form status banner"). It checks
 * the fields as you submit, with an error summary that takes focus and links
 * to each field, then posts JSON to /api/contact. "Message sent" appears only
 * when the server confirms it stored the message; any other answer keeps what
 * you wrote and says what happened. Without JavaScript it is a plain form
 * post: the browser checks the required fields and the route redirects to a
 * page that says whether the message arrived.
 */
export function ContactForm({ fallbackEmail }: { fallbackEmail: string | null }) {
  const id = useId();
  const fieldId = (field: ContactField) => `${id}-${field}`;
  const summaryRef = useRef<HTMLDivElement>(null);
  const bannerRef = useRef<HTMLDivElement>(null);
  const sentRef = useRef<HTMLHeadingElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const [errors, setErrors] = useState<ContactFieldErrors>({});
  const [status, setStatus] = useState<Status>({ kind: "editing" });
  const [messageLength, setMessageLength] = useState(0);
  // Until the script runs, the browser's own checks (required, type=email) apply.
  const enhanced = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );

  function fail(reason: ReactNode) {
    flushSync(() => setStatus({ kind: "failed", reason }));
    bannerRef.current?.focus();
  }

  function showErrors(found: ContactFieldErrors) {
    flushSync(() => {
      setErrors(found);
      setStatus({ kind: "editing" });
    });
    summaryRef.current?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status.kind === "sending") return;

    const data = new FormData(event.currentTarget);
    const values = {
      name: String(data.get("name") ?? ""),
      email: String(data.get("email") ?? ""),
      reason: String(data.get("reason") ?? ""),
      message: String(data.get("message") ?? ""),
      [HONEYPOT_FIELD]: String(data.get(HONEYPOT_FIELD) ?? ""),
    };
    const parsed = contactMessageSchema.safeParse(values);
    if (!parsed.success) {
      showErrors(contactFieldErrors(parsed.error));
      return;
    }

    flushSync(() => {
      setErrors({});
      setStatus({ kind: "sending" });
    });

    let response: Response;
    try {
      response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(values),
      });
    } catch {
      fail("The connection failed before the message reached the server.");
      return;
    }
    const body = (await response.json().catch(() => null)) as ContactResponse | null;

    if (response.status === 201 && body?.ok === true) {
      flushSync(() =>
        setStatus({ kind: "sent", name: parsed.data.name, email: parsed.data.email }),
      );
      sentRef.current?.focus();
      return;
    }
    if (body && !body.ok && body.error === "invalid" && body.fieldErrors) {
      showErrors(body.fieldErrors);
      return;
    }
    fail(failureReason(response.status, body));
  }

  function sendAnother() {
    flushSync(() => {
      setStatus({ kind: "editing" });
      setErrors({});
      setMessageLength(0);
    });
    nameRef.current?.focus();
  }

  if (status.kind === "sent") {
    return (
      <div className="border-accent/40 bg-accent-soft rounded-[var(--radius-card)] border p-6 md:p-8">
        <CircleCheck aria-hidden="true" className="text-accent size-6" />
        <h3 ref={sentRef} tabIndex={-1} className="mt-4 text-2xl font-semibold">
          Message sent
        </h3>
        <p className="text-text-muted mt-3 max-w-[56ch]">
          Thanks, {firstName(status.name)}. Your message is in my inbox, and I&apos;ll reply to{" "}
          <span className="text-text wrap-anywhere">{status.email}</span>.
        </p>
        <button
          type="button"
          onClick={sendAnother}
          className="border-border text-text hover:bg-surface-raised mt-6 inline-flex min-h-11 items-center rounded-full border px-6 text-sm font-medium transition-colors duration-[var(--motion-quick)]"
        >
          Send another message
        </button>
      </div>
    );
  }

  const sending = status.kind === "sending";
  const listed = CONTACT_FIELDS.filter((field) => errors[field]);
  const describedBy = (field: ContactField, hint?: boolean) =>
    [hint && `${fieldId(field)}-hint`, errors[field] && `${fieldId(field)}-error`]
      .filter(Boolean)
      .join(" ") || undefined;
  const clearError = (field: ContactField) => {
    if (!errors[field]) return;
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  return (
    <form
      action="/api/contact"
      method="post"
      noValidate={enhanced}
      onSubmit={submit}
      aria-busy={sending || undefined}
      className="grid gap-6"
    >
      {listed.length > 0 ? (
        <div
          ref={summaryRef}
          tabIndex={-1}
          role="alert"
          aria-labelledby={`${id}-summary`}
          className="border-danger/50 bg-danger/10 rounded-[var(--radius-card)] border p-5"
        >
          <h3 id={`${id}-summary`} className="flex items-center gap-2 font-semibold">
            <CircleAlert aria-hidden="true" className="text-danger size-5 shrink-0" />
            {listed.length === 1 ? "One thing to fix" : `${listed.length} things to fix`}
          </h3>
          <ul className="mt-3 grid gap-1.5 pl-7 text-sm">
            {listed.map((field) => (
              <li key={field}>
                <a
                  href={`#${fieldId(field)}`}
                  onClick={(event) => {
                    event.preventDefault();
                    document.getElementById(fieldId(field))?.focus();
                  }}
                  className="text-danger underline underline-offset-4"
                >
                  {errors[field]}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {status.kind === "failed" ? (
        <div
          ref={bannerRef}
          tabIndex={-1}
          role="alert"
          className="border-danger/50 bg-danger/10 rounded-[var(--radius-card)] border p-5"
        >
          <p className="flex items-center gap-2 font-semibold">
            <CircleAlert aria-hidden="true" className="text-danger size-5 shrink-0" />
            Your message wasn&apos;t sent
          </p>
          <p className="text-text-muted mt-2 pl-7 text-sm leading-relaxed">
            {status.reason} What you wrote is still below.
            {fallbackEmail ? (
              <>
                {" "}
                You can also email me at{" "}
                <a
                  href={`mailto:${fallbackEmail}`}
                  className="text-accent hover:text-focus wrap-anywhere underline underline-offset-4"
                >
                  {fallbackEmail}
                </a>
                .
              </>
            ) : null}
          </p>
        </div>
      ) : null}

      <Field id={fieldId("name")} label="Name" error={errors.name}>
        <input
          ref={nameRef}
          id={fieldId("name")}
          name="name"
          type="text"
          required
          maxLength={CONTACT_LIMITS.name}
          autoComplete="name"
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={describedBy("name")}
          onInput={() => clearError("name")}
          className={inputClass}
        />
      </Field>
      <Field
        id={fieldId("email")}
        label="Email"
        hint="Only used to reply to you."
        error={errors.email}
      >
        <input
          id={fieldId("email")}
          name="email"
          type="email"
          required
          maxLength={CONTACT_LIMITS.email}
          autoComplete="email"
          inputMode="email"
          spellCheck={false}
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={describedBy("email", true)}
          onInput={() => clearError("email")}
          className={inputClass}
        />
      </Field>

      <Field id={fieldId("reason")} label="Reason" optional error={errors.reason}>
        <select
          id={fieldId("reason")}
          name="reason"
          defaultValue=""
          aria-invalid={errors.reason ? true : undefined}
          aria-describedby={describedBy("reason")}
          onChange={() => clearError("reason")}
          className={cn(inputClass, "appearance-auto")}
        >
          <option value="">Choose one</option>
          {CONTACT_REASONS.map((reason) => (
            <option key={reason.value} value={reason.value}>
              {reason.label}
            </option>
          ))}
        </select>
      </Field>

      <Field
        id={fieldId("message")}
        label="Message"
        hint={`Up to ${CONTACT_LIMITS.message.toLocaleString("en-US")} characters.`}
        error={errors.message}
        aside={
          messageLength > 0 ? (
            <span aria-hidden="true" className="text-text-subtle font-mono text-xs tabular-nums">
              {messageLength.toLocaleString("en-US")} /{" "}
              {CONTACT_LIMITS.message.toLocaleString("en-US")}
            </span>
          ) : null
        }
      >
        <textarea
          id={fieldId("message")}
          name="message"
          required
          rows={7}
          maxLength={CONTACT_LIMITS.message}
          aria-invalid={errors.message ? true : undefined}
          aria-describedby={describedBy("message", true)}
          onInput={(event) => {
            setMessageLength(event.currentTarget.value.length);
            clearError("message");
          }}
          className={cn(inputClass, "min-h-40 resize-y leading-relaxed")}
        />
      </Field>

      {/* The spam trap. Hidden from everyone; a person never fills it in. */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor={`${id}-trap`}>Leave this empty</label>
        <input
          id={`${id}-trap`}
          name={HONEYPOT_FIELD}
          type="text"
          tabIndex={-1}
          autoComplete="off"
          defaultValue=""
        />
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <button
          type="submit"
          aria-disabled={sending || undefined}
          className="bg-accent text-bg hover:bg-focus inline-flex min-h-11 items-center justify-center rounded-full px-7 text-sm font-medium transition-[background-color,scale] duration-[var(--motion-quick)] ease-[var(--ease-standard)] aria-disabled:cursor-wait aria-disabled:opacity-70 motion-safe:active:scale-[0.98]"
        >
          {sending ? "Sending…" : "Send message"}
        </button>
        <p className="text-text-subtle text-sm">
          See the{" "}
          <Link
            href="/privacy"
            className="text-text-muted hover:text-text underline underline-offset-4"
          >
            privacy notice
          </Link>{" "}
          for what happens to it.
        </p>
      </div>
      <p role="status" className="sr-only">
        {sending ? "Sending your message…" : ""}
      </p>
    </form>
  );
}

const inputClass =
  "border-border bg-surface text-text placeholder:text-text-subtle aria-[invalid=true]:border-danger mt-2 block w-full rounded-[var(--radius-control)] border px-4 py-3 text-base";

function Field({
  id,
  label,
  hint,
  optional,
  error,
  aside,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  optional?: boolean;
  error?: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
          {optional ? <span className="text-text-subtle font-normal"> (optional)</span> : null}
        </label>
        {aside}
      </div>
      {hint ? (
        <p id={`${id}-hint`} className="text-text-subtle mt-1 text-sm">
          {hint}
        </p>
      ) : null}
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-danger mt-2 text-sm">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

function minutes(seconds: number): string {
  const value = Math.max(1, Math.ceil(seconds / 60));
  if (value < 60) return value === 1 ? "a minute" : `${value} minutes`;
  const hours = Math.round(value / 60);
  return hours === 1 ? "an hour" : `${hours} hours`;
}

/** What went wrong, in a sentence; the banner adds that the text is kept and how else to reach me. */
function failureReason(status: number, body: ContactResponse | null): string {
  if (body && !body.ok) {
    switch (body.error) {
      case "rate_limited":
        return body.scope === "site"
          ? "The form has had an unusual number of messages and is paused for now."
          : `You've sent several messages in a short time, so the form is paused for you for about ${minutes(body.retryAfter ?? 3600)}.`;
      case "unavailable":
        return "The inbox can't be reached right now. Try again in a few minutes.";
      case "rejected":
        return "It was flagged as automated, so it wasn't delivered.";
      default:
        return "The server didn't accept it.";
    }
  }
  return status >= 500
    ? "The server had a problem. Try again in a few minutes."
    : "The server didn't accept it.";
}
