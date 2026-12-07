import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createSupabaseServerClient, type SupabaseServerClient } from "@/lib/supabase/server";

export type AdminContext = {
  supabase: SupabaseServerClient;
  userId: string;
  email: string | null;
};

export type AdminSessionState =
  | { status: "signed-out" }
  | { status: "not-admin"; email: string | null }
  /** An allowlisted account with two-step sign-in on that hasn't entered this session's code. */
  | ({ status: "needs-second-factor" } & AdminContext)
  | ({ status: "admin" } & AdminContext);

/**
 * Data Access Layer entry point for the CMS. Verifies the session (getClaims
 * validates the JWT rather than trusting cookie contents), then asks the
 * database where the account stands. public.admin_access() applies the rule
 * RLS enforces (private.is_admin()): on the admin allowlist and, while two-step
 * sign-in is on, a session verified with an authenticator code (aal2).
 *
 * Memoised per render, so the layout and the page share one check.
 */
export const getAdminSessionState = cache(async (): Promise<AdminSessionState> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return { status: "signed-out" };

  const email = typeof claims.email === "string" ? claims.email : null;
  const { data: access, error: accessError } = await supabase.rpc("admin_access");

  // Fail closed, but loudly: a database error is not the same as "not an admin".
  if (accessError) {
    throw new Error(
      accessError.code === "PGRST202"
        ? "The database has no admin_access() yet: push the migrations (pnpm db:push)."
        : "Could not verify admin access. Try again shortly.",
    );
  }

  const context = { supabase, userId: claims.sub, email };
  if (access === "admin") return { status: "admin", ...context };
  if (access === "needs-second-factor") return { status: "needs-second-factor", ...context };
  if (access === "signed-out") return { status: "signed-out" };
  return { status: "not-admin", email };
});

/**
 * Call at the top of every admin page and every admin Server Action.
 * Hiding UI is not authorization; this is.
 */
export async function requireAdmin(): Promise<AdminContext> {
  const state = await getAdminSessionState();
  if (state.status === "signed-out") redirect("/admin/login");
  if (state.status === "not-admin") redirect("/admin/login?error=not-authorized");
  if (state.status === "needs-second-factor") redirect("/admin/two-factor");
  return state;
}
