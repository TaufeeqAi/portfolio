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
import {
  fieldErrorsOf,
  formFlag,
  formText,
  skillCategorySchema,
  skillSchema,
} from "@/lib/admin/schemas";
import { slugify, uniqueSlug } from "@/lib/admin/slug";
import { requireAdmin } from "@/lib/auth/admin";

type Supabase = Awaited<ReturnType<typeof requireAdmin>>["supabase"];

const GROUP_NOT_FOUND = "That group no longer exists. Reload the page.";
const SKILL_NOT_FOUND = "That tool no longer exists. Reload the page.";

/** Focus groups render from the "skills" tag (projects only change through links). */
function refreshSkills() {
  refreshPublicContent(contentTags.skills);
}

async function takenCategorySlugs(supabase: Supabase, exceptId?: string): Promise<string[]> {
  const { data, error } = await supabase.from("skill_categories").select("id, slug");
  if (error) throw new Error("Slugs could not be checked.");
  return data.filter((row) => row.id !== exceptId).map((row) => row.slug);
}

// ---------------------------------------------------------------------------
// Groups
// ---------------------------------------------------------------------------

export async function createSkillCategory(form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const name = formText(form, "name").trim();
  const requested = formText(form, "slug").trim();
  const taken = await takenCategorySlugs(supabase);
  const parsed = skillCategorySchema.safeParse({
    name,
    // A blank slug is made from the name; a typed one is tidied and must be free.
    slug: requested ? slugify(requested, 40) : uniqueSlug(slugify(name, 40), taken, 40),
    description: formText(form, "description"),
    is_visible: formFlag(form, "is_visible"),
  });
  if (!parsed.success) return failed(CHECK_THE_FORM, fieldErrorsOf(parsed.error));
  if (taken.includes(parsed.data.slug)) {
    return failed(CHECK_THE_FORM, { slug: ["Another group already uses this slug."] });
  }

  const sort_order = await nextSortOrder(supabase, "skill_categories", "end");
  const { error } = await supabase.from("skill_categories").insert({ ...parsed.data, sort_order });
  if (error) return describeDatabaseError(error);
  refreshSkills();
  return succeeded(`Group “${parsed.data.name}” added. Add its tools next.`);
}

export async function updateSkillCategory(id: string, form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  if (!isId(id)) return failed(GROUP_NOT_FOUND);
  const parsed = skillCategorySchema.safeParse({
    name: formText(form, "name"),
    slug: formText(form, "slug"),
    description: formText(form, "description"),
    is_visible: formFlag(form, "is_visible"),
  });
  if (!parsed.success) return failed(CHECK_THE_FORM, fieldErrorsOf(parsed.error));
  if ((await takenCategorySlugs(supabase, id)).includes(parsed.data.slug)) {
    return failed(CHECK_THE_FORM, { slug: ["Another group already uses this slug."] });
  }

  const { data, error } = await supabase
    .from("skill_categories")
    .update(parsed.data)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) return describeDatabaseError(error);
  if (!data) return failed(GROUP_NOT_FOUND);
  refreshSkills();
  return succeeded("Group saved.");
}

/** Deletes a group with its tools (and their links to case studies). */
export async function deleteSkillCategory(id: string): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  if (!isId(id)) return failed(GROUP_NOT_FOUND);
  const { data, error } = await supabase
    .from("skill_categories")
    .delete()
    .eq("id", id)
    .select("name")
    .maybeSingle();
  if (error) return describeDatabaseError(error);
  if (!data) return failed(GROUP_NOT_FOUND);
  refreshSkills();
  return succeeded(`Group “${data.name}” and its tools were deleted.`);
}

export async function reorderSkillCategories(orderedIds: string[]): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const result = await saveOrder(supabase, "skill_categories", orderedIds);
  if (result.ok) refreshSkills();
  return result;
}

// ---------------------------------------------------------------------------
// Tools within a group
// ---------------------------------------------------------------------------

async function lastSkillOrder(supabase: Supabase, categoryId: string): Promise<number> {
  const { data } = await supabase
    .from("skills")
    .select("sort_order")
    .eq("category_id", categoryId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data?.sort_order ?? -1;
}

function readSkillForm(form: FormData) {
  return skillSchema.safeParse({
    name: formText(form, "name"),
    context: formText(form, "context"),
    is_visible: formFlag(form, "is_visible"),
  });
}

export async function createSkill(categoryId: string, form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  if (!isId(categoryId)) return failed(GROUP_NOT_FOUND);
  const parsed = readSkillForm(form);
  if (!parsed.success) return failed(CHECK_THE_FORM, fieldErrorsOf(parsed.error));

  const { error } = await supabase.from("skills").insert({
    ...parsed.data,
    category_id: categoryId,
    sort_order: (await lastSkillOrder(supabase, categoryId)) + 1,
  });
  if (error) {
    // 23503: the group was deleted meanwhile.
    return error.code === "23503" ? failed(GROUP_NOT_FOUND) : describeDatabaseError(error);
  }
  refreshSkills();
  return succeeded(`“${parsed.data.name}” added.`);
}

/** Saves a tool; choosing another group moves it to the end of that group. */
export async function updateSkill(id: string, form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  if (!isId(id)) return failed(SKILL_NOT_FOUND);
  const parsed = readSkillForm(form);
  if (!parsed.success) return failed(CHECK_THE_FORM, fieldErrorsOf(parsed.error));
  const categoryId = formText(form, "category_id");
  if (!isId(categoryId)) return failed(CHECK_THE_FORM, { category_id: ["Choose a group."] });

  const { data: current, error: loadError } = await supabase
    .from("skills")
    .select("category_id")
    .eq("id", id)
    .maybeSingle();
  if (loadError) return describeDatabaseError(loadError);
  if (!current) return failed(SKILL_NOT_FOUND);

  const moved = current.category_id !== categoryId;
  const { error } = await supabase
    .from("skills")
    .update({
      ...parsed.data,
      category_id: categoryId,
      ...(moved ? { sort_order: (await lastSkillOrder(supabase, categoryId)) + 1 } : {}),
    })
    .eq("id", id);
  if (error) {
    return error.code === "23503"
      ? failed(CHECK_THE_FORM, { category_id: ["That group no longer exists."] })
      : describeDatabaseError(error);
  }
  refreshSkills();
  return succeeded(moved ? "Saved and moved to the other group." : "Saved.");
}

export async function deleteSkill(id: string): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  if (!isId(id)) return failed(SKILL_NOT_FOUND);
  const { data, error } = await supabase
    .from("skills")
    .delete()
    .eq("id", id)
    .select("name")
    .maybeSingle();
  if (error) return describeDatabaseError(error);
  if (!data) return failed(SKILL_NOT_FOUND);
  refreshSkills();
  return succeeded(`“${data.name}” was deleted.`);
}

export async function reorderSkills(orderedIds: string[]): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const result = await saveOrder(supabase, "skills", orderedIds);
  if (result.ok) refreshSkills();
  return result;
}
