import "server-only";
import type { AuthError } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { failed, type ActionResult } from "@/lib/admin/result";
import { formText } from "@/lib/admin/schemas";
import { site } from "@/lib/site";

/** Shown in the authenticator app next to the account's email address. */
export const AUTHENTICATOR_ISSUER = `${site.name} portfolio`;

const WRONG_CODE =
  "That code didn't match. Enter the 6-digit code the app shows now (codes change every 30 seconds).";

/** The answer when the code box is empty or isn't six digits. */
export function missingCode(): ActionResult {
  return failed("Enter the 6-digit code.", { code: ["Enter the 6 digits."] });
}

/** The 6-digit code from a form, spaces allowed ("123 456"), or null. */
export function readCode(form: FormData): string | null {
  const code = formText(form, "code").replace(/\s+/g, "");
  return /^\d{6}$/.test(code) ? code : null;
}

/**
 * What a failed code check means for the person at the keyboard. A session can
 * end while the prompt is open: Supabase Auth ends an account's password-only
 * sessions when another of its sessions completes the code step, and signing
 * out ends them all. Then the only way on is to sign in again.
 */
export function codeProblem(error: AuthError): ActionResult {
  if (error.code === "mfa_verification_failed" || error.code === "mfa_challenge_expired") {
    return failed(WRONG_CODE, { code: ["That code didn't match."] });
  }
  if (error.code === "over_request_rate_limit" || error.status === 429) {
    return failed("Too many attempts. Wait a minute, then enter the code the app shows.");
  }
  if (
    error.name === "AuthSessionMissingError" ||
    error.code === "session_not_found" ||
    error.code === "session_expired" ||
    error.status === 401
  ) {
    redirect("/admin/login?error=session-ended");
  }
  return failed("The code couldn't be checked right now. Try again in a moment.");
}

/**
 * GoTrue returns the QR code as an SVG data URL with raw markup; percent-encode
 * the markup so characters like `#` can't cut the URL short.
 */
export function qrCodeSource(qrCode: string): string {
  const markup = qrCode.startsWith("data:") ? qrCode.slice(qrCode.indexOf(",") + 1) : qrCode;
  if (!markup.trimStart().startsWith("<")) return qrCode;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
}
