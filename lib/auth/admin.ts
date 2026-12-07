import "server-only";
import { redirect } from "next/navigation";
import { createSupabaseServerClient, type SupabaseServerClient } from "@/lib/supabase/server";

export type AdminContext = {
  supabase: SupabaseServerClient;
  userId: string;
  email: string | null;
};

export type AdminSessionState =
  | { status: "signed-out" }
  | { status: "not-admin"; email: string | null }
  | ({ status: "admin" } & AdminContext);

/**
 * Data Access Layer entry point for the CMS. Verifies the session (getClaims
 * validates the JWT rather than trusting cookie contents) and checks the admin
 * allowlist. RLS enforces the same rule again in the database.
 */
export async function getAdminSessionState(): Promise<AdminSessionState> {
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
  return { status: "admin", supabase, userId: claims.sub, email };
}

/**
 * Call at the top of every admin page and every admin Server Action.
 * Hiding UI is not authorization; this is.
 */
export async function requireAdmin(): Promise<AdminContext> {
  const state = await getAdminSessionState();
  if (state.status === "signed-out") redirect("/admin/login");
  if (state.status === "not-admin") redirect("/admin/login?error=not-authorized");
  return state;
}
