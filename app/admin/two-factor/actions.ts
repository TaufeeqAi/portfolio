"use server";

import { redirect } from "next/navigation";
import { getAdminSessionState } from "@/lib/auth/admin";
import { failed, type ActionResult } from "@/lib/admin/result";
import { codeProblem, missingCode, readCode } from "@/lib/auth/two-factor";

/**
 * Only an allowlisted account with two-step sign-in on, signed in with its
 * password but without this session's code yet, gets this far.
 */
async function pendingAdmin() {
  const state = await getAdminSessionState();
  if (state.status === "signed-out") redirect("/admin/login");
  if (state.status === "not-admin") redirect("/admin/login?error=not-authorized");
  if (state.status === "admin") redirect("/admin");
  return state;
}

/** The second step of every sign-in while two-step sign-in is on. */
export async function verifyCode(form: FormData): Promise<ActionResult> {
  const { supabase } = await pendingAdmin();
  const code = readCode(form);
  if (!code) return missingCode();

  const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
  const factor = factors?.totp[0];
  if (listError || !factor) return failed("No authenticator is set up yet. Reload the page.");

  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
  if (error) return codeProblem(error);
  redirect("/admin");
}
