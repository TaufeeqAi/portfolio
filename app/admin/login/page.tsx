import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoginForm } from "@/components/admin/login-form";
import { getAdminSessionState } from "@/lib/auth/admin";
import { signOut } from "../actions";

export const metadata: Metadata = { title: "Sign in" };

/**
 * The form is part of the static shell and is rendered exactly once. Only the
 * session-dependent notice streams in. (Rendering the form as a Suspense fallback
 * and again inside the boundary would swap it out and drop anything typed or
 * autofilled before the swap.)
 */
export default function AdminLoginPage({ searchParams }: PageProps<"/admin/login">) {
  return (
    <main
      id="main"
      className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-5 py-16"
    >
      <p className="text-accent font-mono text-xs tracking-[0.16em] uppercase">Admin</p>
      <h1 className="mt-3 text-3xl font-semibold">Sign in</h1>
      <Suspense fallback={null}>
        <SessionNotice searchParams={searchParams} />
      </Suspense>
      <LoginForm />
    </main>
  );
}

/**
 * Admins skip the form; a signed-in non-admin is told why they are here, and
 * someone whose session ended at the code step is told to sign in again.
 */
async function SessionNotice({
  searchParams,
}: {
  searchParams: PageProps<"/admin/login">["searchParams"];
}) {
  const state = await getAdminSessionState();
  if (state.status === "admin") redirect("/admin");
  if (state.status === "needs-second-factor") redirect("/admin/two-factor");
  if (state.status === "signed-out") {
    const { error } = await searchParams;
    return error === "session-ended" ? (
      <p
        role="status"
        className="border-border bg-surface text-text-muted mt-8 rounded-[var(--radius-card)] border p-4 text-sm"
      >
        Your sign-in ended before the code was checked. Sign in again.
      </p>
    ) : null;
  }

  return (
    <div
      role="status"
      className="border-border bg-surface mt-8 rounded-[var(--radius-card)] border p-5"
    >
      <p className="text-text-muted text-sm">
        {state.email ? <span className="text-text">{state.email}</span> : "This account"}{" "}
        doesn&apos;t have admin access. Sign out, or sign in below with the owner account.
      </p>
      <form action={signOut} className="mt-4">
        <button
          type="submit"
          className="border-border min-h-11 rounded-full border px-5 py-2 text-sm"
        >
          Sign out
        </button>
      </form>
    </div>
  );
}
