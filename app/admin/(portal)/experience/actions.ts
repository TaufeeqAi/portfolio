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
import { fieldErrorsOf, readExperienceForm } from "@/lib/admin/schemas";
import { requireAdmin } from "@/lib/auth/admin";

const NOT_FOUND = "That role no longer exists. Reload the page.";

function savedMessage(status: string, verb: "added" | "saved"): string {
  if (status === "published") return `Role ${verb}. It's on the Experience page.`;
  if (status === "archived") return `Role ${verb} as archived. It stays hidden.`;
  return `Role ${verb} as a draft. It stays private until you publish it.`;
}

/** Adds a role at the top of the timeline (newest first). */
export async function createExperience(form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsed = readExperienceForm(form);
  if (!parsed.success) return failed(CHECK_THE_FORM, fieldErrorsOf(parsed.error));

  const sort_order = await nextSortOrder(supabase, "experience", "start");
  const { error } = await supabase.from("experience").insert({ ...parsed.data, sort_order });
  if (error) return describeDatabaseError(error);
  refreshPublicContent(contentTags.experience);
  return succeeded(savedMessage(parsed.data.status, "added"));
}

export async function updateExperience(id: string, form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  if (!isId(id)) return failed(NOT_FOUND);
  const parsed = readExperienceForm(form);
  if (!parsed.success) return failed(CHECK_THE_FORM, fieldErrorsOf(parsed.error));

  const { data, error } = await supabase
    .from("experience")
    .update(parsed.data)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) return describeDatabaseError(error);
  if (!data) return failed(NOT_FOUND);
  refreshPublicContent(contentTags.experience);
  return succeeded(savedMessage(parsed.data.status, "saved"));
}

export async function deleteExperience(id: string): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  if (!isId(id)) return failed(NOT_FOUND);
  const { data, error } = await supabase
    .from("experience")
    .delete()
    .eq("id", id)
    .select("role_title")
    .maybeSingle();
  if (error) return describeDatabaseError(error);
  if (!data) return failed(NOT_FOUND);
  refreshPublicContent(contentTags.experience);
  return succeeded(`“${data.role_title}” was deleted.`);
}

export async function reorderExperience(orderedIds: string[]): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const result = await saveOrder(supabase, "experience", orderedIds);
  if (result.ok) refreshPublicContent(contentTags.experience);
  return result;
}
