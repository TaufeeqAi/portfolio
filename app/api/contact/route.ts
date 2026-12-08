import { handleContactPost } from "@/lib/contact/handler";
import { contactFormConfig, storeContactMessage } from "@/lib/contact/store";

/**
 * The contact form's endpoint (docs/contact-form.md). The checks live in
 * lib/contact/handler.ts; this file wires in the real inbox and the server log.
 * Only POST is defined, so every other method gets 405.
 */
export async function POST(request: Request): Promise<Response> {
  return handleContactPost(request, {
    config: contactFormConfig,
    store: storeContactMessage,
    log: (event, detail) => console.warn(`[contact] ${event}`, detail ?? ""),
  });
}
