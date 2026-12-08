import { z } from "zod";

/**
 * The contact form's fields and the route's answers. Shared by the form, which
 * checks as you submit, and the contact route, whose check is the one that
 * counts. Limits match the inbox table (contact_messages); the database checks
 * them a third time.
 */

export const CONTACT_REASONS = [
  { value: "job", label: "Job opportunity" },
  { value: "collaboration", label: "Collaboration" },
  { value: "freelance", label: "Freelance project" },
  { value: "research", label: "Research discussion" },
  { value: "other", label: "Something else" },
] as const;

export type ContactReason = (typeof CONTACT_REASONS)[number]["value"];

const REASON_VALUES = CONTACT_REASONS.map((reason) => reason.value) as [
  ContactReason,
  ...ContactReason[],
];

export function reasonLabel(value: string | null): string | null {
  return CONTACT_REASONS.find((reason) => reason.value === value)?.label ?? null;
}

export const CONTACT_LIMITS = { name: 120, email: 254, message: 5000 } as const;

/** The spam trap: a field people never see, which scripts tend to fill in. */
export const HONEYPOT_FIELD = "website";

export const CONTACT_FIELDS = ["name", "email", "reason", "message"] as const;
export type ContactField = (typeof CONTACT_FIELDS)[number];

// Postgres text can't hold NUL, and no control character belongs in a name.
// A message keeps its tabs and line breaks.
const LINE_CONTROL = /[\u0000-\u001f\u007f]/;
const TEXT_CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;

export const contactMessageSchema = z.object({
  name: z
    .string({ error: "Enter your name." })
    .trim()
    .min(1, "Enter your name.")
    .max(CONTACT_LIMITS.name, `Keep your name under ${CONTACT_LIMITS.name} characters.`)
    .refine((value) => !LINE_CONTROL.test(value), "Remove the special characters from your name."),
  email: z
    .string({ error: "Enter your email address." })
    .trim()
    .min(1, "Enter your email address.")
    .max(CONTACT_LIMITS.email, "That email address is too long.")
    .pipe(z.email("Enter an email address like name@example.com.")),
  reason: z
    .union([z.enum(REASON_VALUES), z.literal("")], { error: "Choose one of the listed reasons." })
    .optional()
    .transform((value) => value || null),
  message: z
    .string({ error: "Write a message." })
    // Browsers send a textarea's line breaks as CRLF; count each as one character.
    .transform((value) => value.replace(/\r\n?/g, "\n").trim())
    .pipe(
      z
        .string()
        .min(1, "Write a message.")
        .max(
          CONTACT_LIMITS.message,
          `Keep your message under ${CONTACT_LIMITS.message.toLocaleString("en-US")} characters.`,
        )
        .refine(
          (value) => !TEXT_CONTROL.test(value),
          "Remove the special characters from your message.",
        ),
    ),
});

export type ContactMessage = z.output<typeof contactMessageSchema>;

export type ContactFieldErrors = Partial<Record<ContactField, string>>;

/** The first problem with each field, in a shape the form can show. */
export function contactFieldErrors(error: z.ZodError): ContactFieldErrors {
  const errors: ContactFieldErrors = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (isContactField(field) && !errors[field]) errors[field] = issue.message;
  }
  return errors;
}

function isContactField(value: unknown): value is ContactField {
  return typeof value === "string" && (CONTACT_FIELDS as readonly string[]).includes(value);
}

/**
 * The contact route's answer. Only `ok: true` means the message was stored;
 * the form never shows "sent" for anything else.
 */
export type ContactErrorCode =
  /** 422: a field failed validation (see fieldErrors). */
  | "invalid"
  /** 400: the spam trap was filled in. */
  | "rejected"
  /** 429: too many messages from this sender, or from everyone (scope). */
  | "rate_limited"
  /** 503: the inbox can't be reached, or the form is switched off. */
  | "unavailable"
  /** 400: the body isn't valid JSON or form data. */
  | "malformed"
  /** 413: the body is larger than any real message. */
  | "too_large"
  /** 415: neither JSON nor form data. */
  | "unsupported"
  /** 403: not sent from a page on this site. */
  | "forbidden";

export type ContactResponse =
  | { ok: true }
  | {
      ok: false;
      error: ContactErrorCode;
      fieldErrors?: ContactFieldErrors;
      scope?: "sender" | "site";
      /** Seconds until the form takes this sender's messages again. */
      retryAfter?: number;
    };
