"use server";

import { refreshPublicContent, contentTags } from "@/lib/admin/revalidate";
import {
  CHECK_THE_FORM,
  describeDatabaseError,
  failed,
  succeeded,
  type ActionResult,
} from "@/lib/admin/result";
import { altTextSchema, fieldErrorsOf, formText, readProfileForm } from "@/lib/admin/schemas";
import { readUploadedObject, removeStored } from "@/lib/admin/storage";
import { requireAdmin } from "@/lib/auth/admin";

const SAVE_DETAILS_FIRST = "Save your name and headline first.";
const UPLOAD_MISSING = "The uploaded file couldn't be found. Upload it again.";

async function loadFiles(supabase: Awaited<ReturnType<typeof requireAdmin>>["supabase"]) {
  const { data } = await supabase
    .from("profile")
    .select("avatar_path, resume_path")
    .eq("id", 1)
    .maybeSingle();
  return data;
}

/** Saves the profile text (the single row, created on first save). */
export async function saveProfile(form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsed = readProfileForm(form);
  if (!parsed.success) return failed(CHECK_THE_FORM, fieldErrorsOf(parsed.error));

  const { error } = await supabase
    .from("profile")
    .upsert({ id: 1, ...parsed.data }, { onConflict: "id" });
  if (error) return describeDatabaseError(error);
  refreshPublicContent(contentTags.profile);
  return succeeded("Profile saved.");
}

// ---------------------------------------------------------------------------
// Photo
// ---------------------------------------------------------------------------

export async function setAvatar(form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const alt = altTextSchema.safeParse(formText(form, "avatar_alt"));
  if (!alt.success) return failed(CHECK_THE_FORM, { avatar_alt: [alt.error.issues[0]!.message] });
  const upload = await readUploadedObject(supabase, "avatar", form);
  if (!upload) return failed(UPLOAD_MISSING);

  const current = await loadFiles(supabase);
  if (!current) {
    await removeStored(supabase, "site-assets", [upload.path]);
    return failed(SAVE_DETAILS_FIRST);
  }
  const { error } = await supabase
    .from("profile")
    .update({ avatar_path: upload.path, avatar_alt: alt.data })
    .eq("id", 1);
  if (error) return describeDatabaseError(error);
  if (current.avatar_path !== upload.path) {
    await removeStored(supabase, "site-assets", [current.avatar_path]);
  }
  refreshPublicContent(contentTags.profile);
  return succeeded("Photo saved.");
}

export async function updateAvatarAlt(form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const alt = altTextSchema.safeParse(formText(form, "avatar_alt"));
  if (!alt.success) return failed(CHECK_THE_FORM, { avatar_alt: [alt.error.issues[0]!.message] });
  const { data, error } = await supabase
    .from("profile")
    .update({ avatar_alt: alt.data })
    .eq("id", 1)
    .not("avatar_path", "is", null)
    .select("id")
    .maybeSingle();
  if (error) return describeDatabaseError(error);
  if (!data) return failed("Add a photo first.");
  refreshPublicContent(contentTags.profile);
  return succeeded("Alt text saved.");
}

export async function removeAvatar(): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const current = await loadFiles(supabase);
  if (!current?.avatar_path) return failed("There's no photo to remove.");
  const { error } = await supabase
    .from("profile")
    .update({ avatar_path: null, avatar_alt: null })
    .eq("id", 1);
  if (error) return describeDatabaseError(error);
  await removeStored(supabase, "site-assets", [current.avatar_path]);
  refreshPublicContent(contentTags.profile);
  return succeeded("Photo removed.");
}

// ---------------------------------------------------------------------------
// Résumé PDF
// ---------------------------------------------------------------------------

export async function setResume(form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const upload = await readUploadedObject(supabase, "resume", form);
  if (!upload) return failed(UPLOAD_MISSING);

  const current = await loadFiles(supabase);
  if (!current) {
    await removeStored(supabase, "site-assets", [upload.path]);
    return failed(SAVE_DETAILS_FIRST);
  }
  const { error } = await supabase.from("profile").update({ resume_path: upload.path }).eq("id", 1);
  if (error) return describeDatabaseError(error);
  if (current.resume_path !== upload.path) {
    await removeStored(supabase, "site-assets", [current.resume_path]);
  }
  refreshPublicContent(contentTags.profile);
  return succeeded("Résumé PDF saved. The download link now serves it.");
}

export async function removeResume(): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const current = await loadFiles(supabase);
  if (!current?.resume_path) return failed("There's no résumé PDF to remove.");
  const { error } = await supabase.from("profile").update({ resume_path: null }).eq("id", 1);
  if (error) return describeDatabaseError(error);
  await removeStored(supabase, "site-assets", [current.resume_path]);
  refreshPublicContent(contentTags.profile);
  return succeeded("Résumé PDF removed.");
}
