"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const credentialsSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(256),
});

export type SignInState = { error: string | null };

export async function signIn(_previous: SignInState, formData: FormData): Promise<SignInState> {
  const parsed = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: "Enter a valid email address and your password." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  // One generic message: never reveal whether the account exists.
  if (error) return { error: "That email and password combination didn't work." };

  // Go straight to where this session belongs. A Server Action's redirect
  // renders its target in the same response, without passing the proxy, so no
  // admin page should be rendered for a session that can't use it: the code
  // prompt while two-step sign-in is on, the dashboard otherwise, and back here
  // (with a notice) for anyone who isn't an admin. If the check itself fails,
  // the dashboard's own check says what's wrong.
  const { data: access, error: accessError } = await supabase.rpc("admin_access");
  if (accessError || access === "admin") redirect("/admin");
  if (access === "needs-second-factor") redirect("/admin/two-factor");
  redirect("/admin/login?error=not-authorized");
}

export async function signOut(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}
