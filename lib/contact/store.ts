import "server-only";
import { createClient } from "@supabase/supabase-js";
import { isPreviewDeployment } from "@/lib/site-url";
import type { Database } from "@/lib/supabase/database.types";
import type { ContactMessage } from "./schema";

export type ContactFormConfig = { url: string; secretKey: string };

/**
 * The contact form works only when the server has the secret key
 * (SUPABASE_SECRET_KEY, docs/security-model.md §7). Without it the contact
 * page shows the other ways to get in touch, and the route answers 503.
 *
 * A preview deployment never has the form, even when the key is there: a build
 * of an unfinished branch must not write to the live inbox or spend the live
 * rate limits (docs/deployment.md).
 */
export function contactFormConfig(): ContactFormConfig | null {
  if (isPreviewDeployment()) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!url || !secretKey || secretKey.length < 20 || secretKey.startsWith("sb_publishable_")) {
    return null;
  }
  return { url, secretKey };
}

export function isContactFormEnabled(): boolean {
  return contactFormConfig() !== null;
}

export type StoreOutcome =
  | { outcome: "sent" }
  | { outcome: "sender_limit" | "site_limit"; retryAfter: number }
  | { outcome: "failed"; code: string };

/** Long enough for a waking database, short enough to answer before the platform gives up. */
const TIMEOUT_MS = 8_000;

/**
 * The secret key's one use: public.submit_contact_message(), which checks the
 * rate limits and stores the message in one transaction. The client is made
 * per request and never holds a session.
 */
export async function storeContactMessage(
  config: ContactFormConfig,
  message: ContactMessage,
  sender: string,
): Promise<StoreOutcome> {
  const supabase = createClient<Database>(config.url, config.secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: (input, init) =>
        fetch(input, {
          ...init,
          cache: "no-store",
          signal: init?.signal
            ? AbortSignal.any([init.signal, AbortSignal.timeout(TIMEOUT_MS)])
            : AbortSignal.timeout(TIMEOUT_MS),
        }),
    },
  });

  try {
    const { data, error } = await supabase.rpc("submit_contact_message", {
      p_name: message.name,
      p_email: message.email,
      p_message: message.message,
      p_sender: sender,
      ...(message.reason ? { p_reason: message.reason } : {}),
    });
    if (error) return { outcome: "failed", code: error.code || "request_failed" };
    const row = data?.[0];
    if (row?.outcome === "sent") return { outcome: "sent" };
    if (row?.outcome === "sender_limit" || row?.outcome === "site_limit") {
      return { outcome: row.outcome, retryAfter: Math.max(1, row.retry_after) };
    }
    return { outcome: "failed", code: "unexpected_result" };
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    return { outcome: "failed", code: timedOut ? "timeout" : "network" };
  }
}
