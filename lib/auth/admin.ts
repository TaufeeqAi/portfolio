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
  /** An allowlisted account that hasn't verified its second factor in this session. */
  | ({ status: "needs-second-factor" } & AdminContext)
  | ({ status: "admin" } & AdminContext);

/**
 * Data Access Layer entry point for the CMS. Verifies the session (getClaims
 * validates the JWT rather than trusting cookie contents), checks the admin
 * allowlist, and requires the session to be aal2: password plus a verified
 * authenticator code. RLS enforces the same rule again in the database
 * (private.is_admin()).
 *
 * Memoised per render, so the layout and the page share one check.
 */
export const getAdminSessionState = cache(async (): Promise<AdminSessionState> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return { status: "signed-out" };

  const email = typeof claims.email === "string" ? claims.email : null;
  const { data: adminRow, error: adminError } = await supabase
    .from("admin_users")
    .select("user_id")
    .eq("user_id", claims.sub)
    .maybeSingle();

  // Fail closed, but loudly: a database error is not the same as "not an admin".
  if (adminError) throw new Error("Could not verify admin access. Try again shortly.");
  if (!adminRow) return { status: "not-admin", email };

  const context = { supabase, userId: claims.sub, email };
  if (claims.aal !== "aal2") return { status: "needs-second-factor", ...context };
  return { status: "admin", ...context };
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
