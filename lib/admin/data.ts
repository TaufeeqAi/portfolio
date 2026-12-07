import "server-only";
import type { SupabaseServerClient } from "@/lib/supabase/server";
import type { Tables } from "@/lib/supabase/database.types";

/**
 * Admin reads. They run with the admin's own session (RLS shows drafts to an
 * admin only, private.is_admin()) and are never cached: the CMS must show what
 * is saved now.
 * Callers have already passed requireAdmin().
 */

export const PROJECT_LIST_COLUMNS =
  "id, slug, title, status, featured, sort_order, category, tagline, summary, ownership, problem, architecture, evaluation, limitations, tech_stack, capability_groups, cover_path, cover_alt, repo_url, demo_url, updated_at, published_at" as const;

export type AdminProjectRow = Pick<
  Tables<"projects">,
  | "id"
  | "slug"
  | "title"
  | "status"
  | "featured"
  | "sort_order"
  | "category"
  | "tagline"
  | "summary"
  | "ownership"
  | "problem"
  | "architecture"
  | "evaluation"
  | "limitations"
  | "tech_stack"
  | "capability_groups"
  | "cover_path"
  | "cover_alt"
  | "repo_url"
  | "demo_url"
  | "updated_at"
  | "published_at"
>;

/** At most this many projects are listed; far more than a portfolio needs. */
export const PROJECT_LIST_LIMIT = 200;

export async function listAdminProjects(
  supabase: SupabaseServerClient,
): Promise<AdminProjectRow[]> {
  const { data, error } = await supabase
    .from("projects")
    .select(PROJECT_LIST_COLUMNS)
    .order("sort_order")
    .order("title")
    .limit(PROJECT_LIST_LIMIT);
  if (error) throw new Error("Projects could not be loaded. Reload to try again.");
  return data;
}

export async function getAdminSettings(supabase: SupabaseServerClient) {
  const { data, error } = await supabase.from("site_settings").select("key, value_json");
  if (error) throw new Error("Settings could not be loaded. Reload to try again.");
  return data;
}
