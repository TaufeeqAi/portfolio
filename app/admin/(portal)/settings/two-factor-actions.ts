"use server";

import { refresh } from "next/cache";
import { failed, succeeded, type ActionResult } from "@/lib/admin/result";
import { idSchema } from "@/lib/admin/schemas";
import { requireAdmin } from "@/lib/auth/admin";
import {
  AUTHENTICATOR_ISSUER,
  codeProblem,
  missingCode,
  qrCodeSource,
  readCode,
} from "@/lib/auth/two-factor";

export type Enrollment =
  { ok: true; factorId: string; qrCode: string; secret: string } | { ok: false; message: string };

/** Starts turning two-step sign-in on: the QR code and key to add to an app. */
export async function startTwoFactorSetup(): Promise<Enrollment> {
  const { supabase } = await requireAdmin();
  const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
  if (listError) return { ok: false, message: "Your account couldn't be checked. Try again." };
  if (factors.totp.length > 0) {
    return { ok: false, message: "Two-step sign-in is already on. Reload the page." };
  }

  // A setup that was started but never finished leaves an unverified factor behind.
  for (const factor of factors.all) {
    if (factor.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: factor.id });
  }

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: "Authenticator app",
    issuer: AUTHENTICATOR_ISSUER,
  });
  if (error) return { ok: false, message: "Setup couldn't start. Try again in a moment." };
  return {
    ok: true,
    factorId: data.id,
    qrCode: qrCodeSource(data.totp.qr_code),
    secret: data.totp.secret,
  };
}

/**
 * Finishes turning two-step sign-in on with the first code from the app. This
 * session becomes aal2, and Supabase Auth signs out the account's other
 * password-only sessions; from now on every sign-in asks for a code.
 */
export async function finishTwoFactorSetup(
  factorId: string,
  form: FormData,
): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const code = readCode(form);
  if (!code) return missingCode();
  if (!idSchema.safeParse(factorId).success) return failed("Start the setup again.");

  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) return codeProblem(error);
  refresh();
  return succeeded(
    "Two-step sign-in is on. Other devices signed in with only the password were signed out.",
  );
}

/** Drops a setup that was started but not finished (its factor is still unverified). */
export async function cancelTwoFactorSetup(factorId: string): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  if (idSchema.safeParse(factorId).success) {
    const { data: factors } = await supabase.auth.mfa.listFactors();
    const started = factors?.all.find(
      (factor) => factor.id === factorId && factor.status === "unverified",
    );
    if (started) await supabase.auth.mfa.unenroll({ factorId });
  }
  return succeeded("Setup cancelled.");
}

/**
 * Turns two-step sign-in off. It takes a current code from the app, not just
 * the open session, so a signed-in browser left unattended isn't enough.
 */
export async function turnOffTwoFactor(form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const code = readCode(form);
  if (!code) return missingCode();

  const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
  if (listError) return failed("Your account couldn't be checked. Try again.");
  const authenticator = factors.totp[0];
  if (!authenticator) {
    refresh();
    return succeeded("Two-step sign-in is already off.");
  }

  const { error } = await supabase.auth.mfa.challengeAndVerify({
    factorId: authenticator.id,
    code,
  });
  if (error) return codeProblem(error);

  // Removing a verified factor needs an aal2 session, and removing the one this
  // session was verified with drops it to aal1, so that one goes last.
  const others = factors.all.filter((factor) => factor.id !== authenticator.id);
  for (const factor of [...others, authenticator]) {
    const { error: removeError } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
    if (removeError) {
      refresh();
      return failed("Two-step sign-in couldn't be turned off. Try again in a moment.");
    }
  }
  refresh();
  return succeeded("Two-step sign-in is off. Your password alone now opens the admin.");
}
