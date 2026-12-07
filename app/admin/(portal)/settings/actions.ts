"use server";

import { getAdminSettings } from "@/lib/admin/data";
import { contentTags, refreshPublicContent } from "@/lib/admin/revalidate";
import {
  CHECK_THE_FORM,
  describeDatabaseError,
  failed,
  succeeded,
  type ActionResult,
} from "@/lib/admin/result";
import {
  contactFormSchema,
  fieldErrorsOf,
  formFlag,
  formText,
  heroFormSchema,
  seoFormSchema,
} from "@/lib/admin/schemas";
import { requireAdmin } from "@/lib/auth/admin";
import { parseSiteSettings } from "@/lib/content/settings";
import type { Json } from "@/lib/supabase/database.types";

type SettingKey = "hero" | "sections" | "seo" | "contact";

async function saveSetting(
  supabase: Awaited<ReturnType<typeof requireAdmin>>["supabase"],
  key: SettingKey,
  value: { [field: string]: Json },
  message: string,
): Promise<ActionResult> {
  const { error } = await supabase
    .from("site_settings")
    .upsert({ key, value_json: value }, { onConflict: "key" });
  if (error) return describeDatabaseError(error);
  refreshPublicContent(contentTags.siteSettings);
  return succeeded(message);
}

export async function saveHeroSettings(form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsed = heroFormSchema.safeParse({
    eyebrow: formText(form, "eyebrow"),
    headline: formText(form, "headline"),
    lead: formText(form, "lead"),
    techLine: formText(form, "techLine"),
    availability: formText(form, "availability"),
  });
  if (!parsed.success) return failed(CHECK_THE_FORM, fieldErrorsOf(parsed.error));
  return saveSetting(supabase, "hero", parsed.data, "Homepage introduction saved.");
}

/**
 * Only the Experience switch is editable. Writing and the universe section
 * don't exist yet, so their stored values are kept as they are (off).
 */
export async function saveSectionSettings(form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const current = parseSiteSettings(await getAdminSettings(supabase)).sections;
  const experience = formFlag(form, "experience");
  return saveSetting(
    supabase,
    "sections",
    { ...current, experience },
    experience
      ? "Experience page switched on. It appears once a role is published."
      : "Experience page switched off.",
  );
}

export async function saveSeoSettings(form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsed = seoFormSchema.safeParse({ description: formText(form, "description") });
  if (!parsed.success) return failed(CHECK_THE_FORM, fieldErrorsOf(parsed.error));
  return saveSetting(supabase, "seo", parsed.data, "Search description saved.");
}

export async function saveContactSettings(form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsed = contactFormSchema.safeParse({
    headline: formText(form, "headline"),
    intro: formText(form, "intro"),
  });
  if (!parsed.success) return failed(CHECK_THE_FORM, fieldErrorsOf(parsed.error));
  return saveSetting(supabase, "contact", parsed.data, "Contact page text saved.");
}
