import "server-only";
import type { SupabaseServerClient } from "@/lib/supabase/server";
import { describeDatabaseError, failed, succeeded, type ActionResult } from "./result";
import { idSchema } from "./schemas";

/** Tables whose rows the admin can reorder (the same allowlist as public.reorder_rows). */
export type OrderedTable =
  | "projects"
  | "project_media"
  | "experience"
  | "education"
  | "skill_categories"
  | "skills"
  | "social_links";

export function isId(value: unknown): value is string {
  return idSchema.safeParse(value).success;
}

/**
 * Saves a list's order in one statement (public.reorder_rows). RLS lets only an
 * admin change anything (private.is_admin()); for anyone else no row changes.
 */
export async function saveOrder(
  supabase: SupabaseServerClient,
  table: OrderedTable,
  orderedIds: unknown,
): Promise<ActionResult> {
  if (
    !Array.isArray(orderedIds) ||
    orderedIds.length === 0 ||
    orderedIds.length > 500 ||
    !orderedIds.every(isId)
  ) {
    return failed("That order couldn't be saved. Reload the page.");
  }
  const { error } = await supabase.rpc("reorder_rows", {
    target_table: table,
    ordered_ids: orderedIds,
  });
  if (error) return describeDatabaseError(error);
  return succeeded("Order saved.");
}

/**
 * The sort position for a new row: after the last one, or before the first
 * (timelines put the newest entry on top).
 */
export async function nextSortOrder(
  supabase: SupabaseServerClient,
  table: "projects" | "experience" | "education" | "skill_categories" | "social_links",
  at: "start" | "end",
): Promise<number> {
  const { data } = await supabase
    .from(table)
    .select("sort_order")
    .order("sort_order", { ascending: at === "start" })
    .limit(1)
    .maybeSingle();
  const edge = (data as { sort_order: number } | null)?.sort_order;
  if (edge === undefined) return 0;
  return at === "start" ? edge - 1 : edge + 1;
}
