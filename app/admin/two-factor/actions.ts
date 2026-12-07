"use server";

import type { AuthError } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { getAdminSessionState } from "@/lib/auth/admin";
import { failed, type ActionResult } from "@/lib/admin/result";
import { formText, idSchema } from "@/lib/admin/schemas";
import { site } from "@/lib/site";

/** Shown in the authenticator app next to the account's email address. */
const ISSUER = `${site.name} portfolio`;

const WRONG_CODE =
  "That code didn't match. Enter the 6-digit code the app shows now (codes change every 30 seconds).";

/**
 * What a failed code check means for the person at the keyboard. A session can
 * end while the prompt is open: Supabase Auth ends an account's password-only
 * sessions when another of its sessions completes the code step, and signing
 * out ends them all. Then the only way on is to sign in again.
 */
function codeProblem(error: AuthError): ActionResult {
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

export type Enrollment =
  { ok: true; factorId: string; qrCode: string; secret: string } | { ok: false; message: string };

/**
 * Only an allowlisted account that has signed in with its password, and hasn't
 * verified a second factor in this session yet, gets this far.
 */
async function pendingAdmin() {
  const state = await getAdminSessionState();
  if (state.status === "signed-out") redirect("/admin/login");
  if (state.status === "not-admin") redirect("/admin/login?error=not-authorized");
  if (state.status === "admin") redirect("/admin");
  return state;
}

function readCode(form: FormData): string | null {
  const code = formText(form, "code").replace(/\s+/g, "");
  return /^\d{6}$/.test(code) ? code : null;
}

/**
 * GoTrue returns the QR code as an SVG data URL with raw markup; percent-encode
 * the markup so characters like `#` can't cut the URL short.
 */
function qrCodeSource(qrCode: string): string {
  const markup = qrCode.startsWith("data:") ? qrCode.slice(qrCode.indexOf(",") + 1) : qrCode;
  if (!markup.trimStart().startsWith("<")) return qrCode;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
}

/** Starts setting up an authenticator app: returns the QR code and key to add to it. */
export async function startEnrollment(): Promise<Enrollment> {
  const { supabase } = await pendingAdmin();
  const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
  if (listError) return { ok: false, message: "Your account couldn't be checked. Try again." };
  if (factors.totp.length > 0) {
    return { ok: false, message: "An authenticator is already set up. Reload and enter its code." };
  }

  // A setup that was started but never finished leaves an unverified factor behind.
  for (const factor of factors.all) {
    if (factor.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: factor.id });
  }

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: "Authenticator app",
    issuer: ISSUER,
  });
  if (error) return { ok: false, message: "Setup couldn't start. Try again in a moment." };
  return {
    ok: true,
    factorId: data.id,
    qrCode: qrCodeSource(data.totp.qr_code),
    secret: data.totp.secret,
  };
}

/** Finishes setup with the first code from the app; the session becomes aal2. */
export async function confirmEnrollment(factorId: string, form: FormData): Promise<ActionResult> {
  const { supabase } = await pendingAdmin();
  const code = readCode(form);
  if (!code) return failed("Enter the 6-digit code.", { code: ["Enter the 6 digits."] });
  if (!idSchema.safeParse(factorId).success) return failed("Start the setup again.");

  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) return codeProblem(error);
  redirect("/admin");
}

/** The second step of every sign-in once an authenticator is set up. */
export async function verifyCode(form: FormData): Promise<ActionResult> {
  const { supabase } = await pendingAdmin();
  const code = readCode(form);
  if (!code) return failed("Enter the 6-digit code.", { code: ["Enter the 6 digits."] });

  const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
  const factor = factors?.totp[0];
  if (listError || !factor) return failed("No authenticator is set up yet. Reload the page.");

  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
  if (error) return codeProblem(error);
  redirect("/admin");
}
