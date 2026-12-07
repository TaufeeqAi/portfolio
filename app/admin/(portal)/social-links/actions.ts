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
import { fieldErrorsOf, formFlag, formText, socialLinkSchema } from "@/lib/admin/schemas";
import { requireAdmin } from "@/lib/auth/admin";

const NOT_FOUND = "That link no longer exists. Reload the page.";

function readLinkForm(form: FormData) {
  return socialLinkSchema.safeParse({
    label: formText(form, "label"),
    url: formText(form, "url"),
    icon_key: formText(form, "icon_key"),
    is_visible: formFlag(form, "is_visible"),
  });
}

export async function createSocialLink(form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsed = readLinkForm(form);
  if (!parsed.success) return failed(CHECK_THE_FORM, fieldErrorsOf(parsed.error));

  const sort_order = await nextSortOrder(supabase, "social_links", "end");
  const { error } = await supabase.from("social_links").insert({ ...parsed.data, sort_order });
  if (error) return describeDatabaseError(error);
  refreshPublicContent(contentTags.socialLinks);
  return succeeded(`“${parsed.data.label}” added.`);
}

export async function updateSocialLink(id: string, form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  if (!isId(id)) return failed(NOT_FOUND);
  const parsed = readLinkForm(form);
  if (!parsed.success) return failed(CHECK_THE_FORM, fieldErrorsOf(parsed.error));

  const { data, error } = await supabase
    .from("social_links")
    .update(parsed.data)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) return describeDatabaseError(error);
  if (!data) return failed(NOT_FOUND);
  refreshPublicContent(contentTags.socialLinks);
  return succeeded("Link saved.");
}

export async function deleteSocialLink(id: string): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  if (!isId(id)) return failed(NOT_FOUND);
  const { data, error } = await supabase
    .from("social_links")
    .delete()
    .eq("id", id)
    .select("label")
    .maybeSingle();
  if (error) return describeDatabaseError(error);
  if (!data) return failed(NOT_FOUND);
  refreshPublicContent(contentTags.socialLinks);
  return succeeded(`“${data.label}” was deleted.`);
}

export async function reorderSocialLinks(orderedIds: string[]): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const result = await saveOrder(supabase, "social_links", orderedIds);
  if (result.ok) refreshPublicContent(contentTags.socialLinks);
  return result;
}
