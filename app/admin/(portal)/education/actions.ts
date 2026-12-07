"use server";

import { isId, nextSortOrder, saveOrder } from "@/lib/admin/mutations";
import { contentTags, refreshPublicContent } from "@/lib/admin/revalidate";
import {
  CHECK_THE_FORM,
  describeDatabaseError,
  failed,
  succeeded,
  type ActionResult,
} from "@/lib/admin/result";
import { fieldErrorsOf, readEducationForm } from "@/lib/admin/schemas";
import { requireAdmin } from "@/lib/auth/admin";

const NOT_FOUND = "That entry no longer exists. Reload the page.";

/** Adds a qualification at the top of the list (newest first). */
export async function createEducation(form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsed = readEducationForm(form);
  if (!parsed.success) return failed(CHECK_THE_FORM, fieldErrorsOf(parsed.error));

  const sort_order = await nextSortOrder(supabase, "education", "start");
  const { error } = await supabase.from("education").insert({ ...parsed.data, sort_order });
  if (error) return describeDatabaseError(error);
  refreshPublicContent(contentTags.education);
  return succeeded(
    parsed.data.is_visible ? "Added. It's on the About page and the résumé." : "Added, hidden.",
  );
}

export async function updateEducation(id: string, form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  if (!isId(id)) return failed(NOT_FOUND);
  const parsed = readEducationForm(form);
  if (!parsed.success) return failed(CHECK_THE_FORM, fieldErrorsOf(parsed.error));

  const { data, error } = await supabase
    .from("education")
    .update(parsed.data)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) return describeDatabaseError(error);
  if (!data) return failed(NOT_FOUND);
  refreshPublicContent(contentTags.education);
  return succeeded("Saved.");
}

export async function deleteEducation(id: string): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  if (!isId(id)) return failed(NOT_FOUND);
  const { data, error } = await supabase
    .from("education")
    .delete()
    .eq("id", id)
    .select("qualification")
    .maybeSingle();
  if (error) return describeDatabaseError(error);
  if (!data) return failed(NOT_FOUND);
  refreshPublicContent(contentTags.education);
  return succeeded(`“${data.qualification}” was deleted.`);
}

export async function reorderEducation(orderedIds: string[]): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const result = await saveOrder(supabase, "education", orderedIds);
  if (result.ok) refreshPublicContent(contentTags.education);
  return result;
}
