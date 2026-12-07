"use client";

import type { ActionResult } from "@/lib/admin/result";

/** Next.js signals redirect() and notFound() by throwing; those must keep propagating. */
function isNavigationSignal(error: unknown): boolean {
  const digest = (error as { digest?: unknown } | null)?.digest;
  return (
    typeof digest === "string" &&
    (digest.startsWith("NEXT_REDIRECT") ||
      digest.startsWith("NEXT_HTTP_ERROR_FALLBACK") ||
      digest === "NEXT_NOT_FOUND")
  );
}

/**
 * Calls a Server Action and always settles on a result the UI can show. An
 * action that redirects never returns here: the router navigates instead.
 */
export async function runAction(action: () => Promise<ActionResult>): Promise<ActionResult> {
  try {
    return await action();
  } catch (error) {
    if (isNavigationSignal(error)) throw error;
    return {
      ok: false,
      message: "The server couldn't complete that. Check your connection and try again.",
    };
  }
}
