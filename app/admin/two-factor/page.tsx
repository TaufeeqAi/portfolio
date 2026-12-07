import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { VerifyCodeForm } from "@/components/admin/two-factor";
import { buttonClass } from "@/components/admin/styles";
import { getAdminSessionState } from "@/lib/auth/admin";
import { signOut } from "../actions";

export const metadata: Metadata = { title: "Two-step verification" };

/**
 * The second sign-in step while two-step sign-in is on (it's turned on and off
 * in Settings). Admin access then needs a session verified with an
 * authenticator code (aal2); the database checks the same thing on every query.
 */
export default function TwoFactorPage() {
  return (
    <main
      id="main"
      className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-16"
    >
      <p className="text-accent font-mono text-xs tracking-[0.16em] uppercase">Admin</p>
      <h1 className="mt-3 text-3xl font-semibold">Two-step verification</h1>
      <Suspense fallback={<p className="text-text-muted mt-6">Checking your session…</p>}>
        <SecondStep />
      </Suspense>
    </main>
  );
}

async function SecondStep() {
  const state = await getAdminSessionState();
  if (state.status === "signed-out") redirect("/admin/login");
  if (state.status === "not-admin") redirect("/admin/login?error=not-authorized");
  // Two-step sign-in is off, or this session's code was already entered.
  if (state.status === "admin") redirect("/admin");

  return (
    <>
      <p className="text-text-muted mt-4">
        Enter the code from your authenticator app to finish signing in.
      </p>
      <VerifyCodeForm />
      <details className="text-text-subtle mt-6 text-sm">
        <summary className="hover:text-text min-h-11 cursor-pointer py-2">
          Lost access to the app?
        </summary>
        <p className="mt-2">
          From the project folder, run{" "}
          <code className="font-mono">pnpm admin:reset-2fa &lt;your email&gt;</code>. It needs the
          database connection string and removes the authenticator, which turns two-step sign-in
          off: your password alone then signs you in, and you can turn it on again in Settings.
        </p>
      </details>
      <form action={signOut} className="mt-8">
        <button type="submit" className={buttonClass("quiet", "px-0")}>
          Sign out
        </button>
      </form>
    </>
  );
}
