import "server-only";
import { clientAddress, isSameOrigin, readBody, requestFormat, senderKey } from "./request";
import {
  contactFieldErrors,
  contactMessageSchema,
  HONEYPOT_FIELD,
  type ContactMessage,
  type ContactResponse,
} from "./schema";
import type { ContactFormConfig, StoreOutcome } from "./store";

/**
 * Comfortably above the largest real message: 5,000 characters of a script
 * that takes three bytes each, percent-encoded by a plain form post.
 */
export const MAX_BODY_BYTES = 64 * 1024;

/** Where a plain form post (no JavaScript) lands. */
export const SENT_PAGE = "/contact/sent";
export const NOT_SENT_PAGE = "/contact/not-sent";

export type ContactDependencies = {
  config: () => ContactFormConfig | null;
  store: (
    config: ContactFormConfig,
    message: ContactMessage,
    sender: string,
  ) => Promise<StoreOutcome>;
  /** Server log. Never given a name, an address, an IP or message text. */
  log: (event: string, detail?: Record<string, string>) => void;
};

/**
 * The contact route, in the order the checks are cheapest: format, origin,
 * size, the spam trap, the fields, then the database, which applies the rate
 * limits as it stores the message. Every answer but 201 means nothing was
 * stored. The form's fetch gets JSON; a plain form post is redirected to a
 * page that says what happened.
 */
export async function handleContactPost(
  request: Request,
  deps: ContactDependencies,
): Promise<Response> {
  const format = requestFormat(request.headers);
  if (!format) return json(415, { ok: false, error: "unsupported" });
  if (!isSameOrigin(request.headers)) return json(403, { ok: false, error: "forbidden" });

  const body = await readBody(request, MAX_BODY_BYTES);
  if (!body.ok)
    return json(body.error === "too_large" ? 413 : 400, { ok: false, error: body.error });

  const fields = format === "json" ? parseObject(body.text) : parseForm(body.text);
  if (!fields) return json(400, { ok: false, error: "malformed" });
  const reply = format === "json" ? json : redirectAfterPost;

  // A person never sees this field, so anything in it came from a script.
  const trap = fields[HONEYPOT_FIELD];
  if (trap !== undefined && trap !== null && trap !== "") {
    deps.log("refused: the spam trap was filled in");
    return reply(400, { ok: false, error: "rejected" });
  }

  const parsed = contactMessageSchema.safeParse(fields);
  if (!parsed.success) {
    return reply(422, {
      ok: false,
      error: "invalid",
      fieldErrors: contactFieldErrors(parsed.error),
    });
  }

  const config = deps.config();
  if (!config) {
    deps.log("unavailable: the contact form is off (no SUPABASE_SECRET_KEY, or a preview)");
    return reply(503, { ok: false, error: "unavailable" });
  }

  const sender = senderKey(clientAddress(request.headers), config.secretKey);
  const stored = await deps.store(config, parsed.data, sender);
  switch (stored.outcome) {
    case "sent":
      return reply(201, { ok: true });
    case "sender_limit":
    case "site_limit":
      return reply(
        429,
        {
          ok: false,
          error: "rate_limited",
          scope: stored.outcome === "sender_limit" ? "sender" : "site",
          retryAfter: stored.retryAfter,
        },
        { "Retry-After": String(stored.retryAfter) },
      );
    case "failed":
      deps.log("unavailable: the message could not be stored", { code: stored.code });
      return reply(503, { ok: false, error: "unavailable" });
  }
}

function json(status: number, body: ContactResponse, headers?: Record<string, string>): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

/** 303 See Other: the browser follows it with a GET, so a reload can't post the message twice. */
function redirectAfterPost(_status: number, body: ContactResponse): Response {
  return new Response(null, {
    status: 303,
    headers: { Location: body.ok ? SENT_PAGE : NOT_SENT_PAGE, "Cache-Control": "no-store" },
  });
}

function parseObject(text: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(text);
    return value !== null && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function parseForm(text: string): Record<string, unknown> {
  const fields: Record<string, string> = {};
  for (const [key, value] of new URLSearchParams(text)) {
    if (!(key in fields)) fields[key] = value;
  }
  return fields;
}
