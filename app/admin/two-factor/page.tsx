import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { EnrollAuthenticator, VerifyCodeForm } from "@/components/admin/two-factor";
import { buttonClass } from "@/components/admin/styles";
import { getAdminSessionState } from "@/lib/auth/admin";
import { signOut } from "../actions";

export const metadata: Metadata = { title: "Two-step verification" };

/**
 * The second sign-in step. Admin access needs a session verified with an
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
  if (state.status === "admin") redirect("/admin");

  const { data, error } = await state.supabase.auth.mfa.listFactors();
  if (error) throw new Error("Could not load the account's sign-in methods. Try again shortly.");
  const hasAuthenticator = data.totp.length > 0;

  return (
    <>
      {hasAuthenticator ? (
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
              <code className="font-mono">pnpm admin:reset-2fa &lt;your email&gt;</code>. It needs
              the database connection string and removes the authenticator, so you can set up a new
              one at your next sign-in.
            </p>
          </details>
        </>
      ) : (
        <>
          <p className="text-text-muted mt-4">
            Admin access needs a second step after your password: a code from an authenticator app
            on your phone or in your password manager. Set it up once; after that, every sign-in
            asks for the current code.
          </p>
          <EnrollAuthenticator />
        </>
      )}
      <form action={signOut} className="mt-8">
        <button type="submit" className={buttonClass("quiet", "px-0")}>
          Sign out
        </button>
      </form>
    </>
  );
}
