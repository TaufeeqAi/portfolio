"use server";

import { redirect } from "next/navigation";
import { missingRequired, publishChecklist } from "@/lib/admin/checklist";
import { PROJECT_LIST_COLUMNS } from "@/lib/admin/data";
import { isId as validId, nextSortOrder, saveOrder } from "@/lib/admin/mutations";
import { refreshProjects } from "@/lib/admin/revalidate";
import {
  CHECK_THE_FORM,
  describeDatabaseError,
  failed,
  succeeded,
  type ActionResult,
} from "@/lib/admin/result";
import {
  altTextSchema,
  fieldErrorsOf,
  formList,
  formText,
  mediaDetailsSchema,
  newProjectSchema,
  readProjectForm,
} from "@/lib/admin/schemas";
import { slugify, uniqueSlug } from "@/lib/admin/slug";
import { readUploadedObject, removeStored } from "@/lib/admin/storage";
import { requireAdmin } from "@/lib/auth/admin";
import { parseSceneConfigText } from "@/lib/universe/schema";

const NOT_FOUND = "That project no longer exists. Reload the page.";
/** Far above any valid config (16 stages of 400-character descriptions), so only junk is cut off. */
const MAX_SCENE_TEXT = 100_000;

async function takenSlugs(
  supabase: Awaited<ReturnType<typeof requireAdmin>>["supabase"],
  exceptId?: string,
) {
  const { data, error } = await supabase.from("projects").select("id, slug");
  if (error) throw new Error("Slugs could not be checked.");
  return data.filter((row) => row.id !== exceptId).map((row) => row.slug);
}

// ---------------------------------------------------------------------------
// Create and edit
// ---------------------------------------------------------------------------

/** Creates a draft from a title (and optional slug), then opens it in the editor. */
export async function createProject(form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsed = newProjectSchema.safeParse({
    title: formText(form, "title"),
    slug: formText(form, "slug"),
  });
  if (!parsed.success) return failed(CHECK_THE_FORM, fieldErrorsOf(parsed.error));

  const taken = await takenSlugs(supabase);
  const requested = parsed.data.slug ? slugify(parsed.data.slug) : "";
  if (parsed.data.slug && !requested) {
    return failed(CHECK_THE_FORM, { slug: ["Use letters or numbers in the slug."] });
  }
  if (requested && taken.includes(requested)) {
    return failed(CHECK_THE_FORM, { slug: ["Another project already uses this slug."] });
  }
  const slug = requested || uniqueSlug(slugify(parsed.data.title), taken);

  const { data, error } = await supabase
    .from("projects")
    .insert({
      title: parsed.data.title,
      slug,
      status: "draft",
      sort_order: await nextSortOrder(supabase, "projects", "end"),
    })
    .select("id")
    .single();
  if (error) return describeDatabaseError(error);
  redirect(`/admin/projects/${data.id}`);
}

/** Saves the editor's main form: text, lists, links and the skills it demonstrates. */
export async function updateProject(id: string, form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  if (!validId(id)) return failed(NOT_FOUND);
  const parsed = readProjectForm(form);
  if (!parsed.success) return failed(CHECK_THE_FORM, fieldErrorsOf(parsed.error));
  const input = parsed.data;

  const { data: current, error: loadError } = await supabase
    .from("projects")
    .select("slug, status, cover_path, cover_alt")
    .eq("id", id)
    .maybeSingle();
  if (loadError) return describeDatabaseError(loadError);
  if (!current) return failed(NOT_FOUND);

  // A published project must stay complete; say which fields, not "constraint failed".
  if (current.status === "published") {
    const missing = missingRequired(
      publishChecklist({ ...input, cover_path: current.cover_path, cover_alt: current.cover_alt }),
    );
    if (missing.length > 0) {
      return failed(
        `A published case study needs: ${missing.map((item) => item.label).join(", ")}. Unpublish it first to leave these empty.`,
      );
    }
  }

  if ((await takenSlugs(supabase, id)).includes(input.slug)) {
    return failed(CHECK_THE_FORM, { slug: ["Another project already uses this slug."] });
  }

  const skillIds = formList(form, "skill_ids").filter(validId);

  const { error } = await supabase.from("projects").update(input).eq("id", id);
  if (error) return describeDatabaseError(error);

  // Replace the project's skill links with the ticked ones.
  const removeLinks = supabase.from("project_skills").delete().eq("project_id", id);
  const { error: unlinkError } =
    skillIds.length > 0
      ? await removeLinks.not("skill_id", "in", `(${skillIds.join(",")})`)
      : await removeLinks;
  if (unlinkError) return describeDatabaseError(unlinkError);
  if (skillIds.length > 0) {
    const { error: linkError } = await supabase.from("project_skills").upsert(
      skillIds.map((skillId) => ({ project_id: id, skill_id: skillId })),
      { onConflict: "project_id,skill_id", ignoreDuplicates: true },
    );
    if (linkError) return describeDatabaseError(linkError);
  }

  // The "projects" tag also covers the focus groups, which show the skill links.
  refreshProjects(current.slug, input.slug);
  return succeeded(
    current.status === "published" ? "Saved. The live case study is updated." : "Draft saved.",
  );
}

// ---------------------------------------------------------------------------
// Lifecycle
// ---------------------------------------------------------------------------

async function setStatus(
  id: string,
  from: readonly string[],
  to: "draft" | "published" | "archived",
  message: string,
): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  if (!validId(id)) return failed(NOT_FOUND);
  const { data: project, error: loadError } = await supabase
    .from("projects")
    .select(PROJECT_LIST_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (loadError) return describeDatabaseError(loadError);
  if (!project) return failed(NOT_FOUND);
  if (!from.includes(project.status)) {
    return failed(`This project is ${project.status}. Reload the page to see its current state.`);
  }

  if (to === "published") {
    const missing = missingRequired(publishChecklist(project));
    if (missing.length > 0) {
      return failed(`Before publishing, fill in: ${missing.map((item) => item.label).join(", ")}.`);
    }
  }

  const { error } = await supabase.from("projects").update({ status: to }).eq("id", id);
  if (error) return describeDatabaseError(error);
  refreshProjects(project.slug);
  return succeeded(message);
}

export async function publishProject(id: string): Promise<ActionResult> {
  return setStatus(id, ["draft"], "published", "Published. The case study is live.");
}

export async function unpublishProject(id: string): Promise<ActionResult> {
  return setStatus(id, ["published"], "draft", "Unpublished. It's a private draft again.");
}

export async function archiveProject(id: string): Promise<ActionResult> {
  return setStatus(
    id,
    ["draft", "published"],
    "archived",
    "Archived. It's hidden everywhere until you restore it.",
  );
}

export async function restoreProject(id: string): Promise<ActionResult> {
  return setStatus(id, ["archived"], "draft", "Restored as a draft.");
}

/**
 * Deletes a draft or archived project for good, with its gallery rows, and then
 * the files only it used. A published project must be unpublished first, so this
 * never changes a public page.
 */
export async function deleteProject(id: string): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  if (!validId(id)) return failed(NOT_FOUND);
  const { data: project, error: loadError } = await supabase
    .from("projects")
    .select("status, title, cover_path, project_media (storage_path)")
    .eq("id", id)
    .maybeSingle();
  if (loadError) return describeDatabaseError(loadError);
  if (!project) return failed(NOT_FOUND);
  if (project.status === "published") return failed("Unpublish the project before deleting it.");

  const { error } = await supabase.from("projects").delete().eq("id", id);
  if (error) return describeDatabaseError(error);

  // Rows are gone, so these files are unused now (unless another project shares one).
  await removeStored(supabase, "project-media", [
    project.cover_path,
    ...project.project_media.map((item) => item.storage_path),
  ]);
  return succeeded(`“${project.title}” was deleted.`);
}

/** Saves a new order for the project list (the public order of published projects). */
export async function reorderProjects(orderedIds: string[]): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const result = await saveOrder(supabase, "projects", orderedIds);
  if (result.ok) refreshProjects();
  return result;
}

// ---------------------------------------------------------------------------
// Cover image
// ---------------------------------------------------------------------------

async function loadSlugAndCover(
  supabase: Awaited<ReturnType<typeof requireAdmin>>["supabase"],
  id: string,
) {
  const { data } = await supabase
    .from("projects")
    .select("slug, cover_path")
    .eq("id", id)
    .maybeSingle();
  return data;
}

/** Sets the cover from a finished upload, then deletes the previous cover file. */
export async function setProjectCover(id: string, form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  if (!validId(id)) return failed(NOT_FOUND);
  const alt = altTextSchema.safeParse(formText(form, "cover_alt"));
  if (!alt.success) return failed(CHECK_THE_FORM, { cover_alt: [alt.error.issues[0]!.message] });
  const upload = await readUploadedObject(supabase, "cover", form);
  if (!upload) return failed("The uploaded file couldn't be found. Upload it again.");

  const project = await loadSlugAndCover(supabase, id);
  if (!project) return failed(NOT_FOUND);
  const { error } = await supabase
    .from("projects")
    .update({ cover_path: upload.path, cover_alt: alt.data })
    .eq("id", id);
  if (error) return describeDatabaseError(error);
  if (project.cover_path !== upload.path) {
    await removeStored(supabase, "project-media", [project.cover_path]);
  }
  refreshProjects(project.slug);
  return succeeded("Cover image saved.");
}

export async function updateCoverAlt(id: string, form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  if (!validId(id)) return failed(NOT_FOUND);
  const alt = altTextSchema.safeParse(formText(form, "cover_alt"));
  if (!alt.success) return failed(CHECK_THE_FORM, { cover_alt: [alt.error.issues[0]!.message] });
  const { data, error } = await supabase
    .from("projects")
    .update({ cover_alt: alt.data })
    .eq("id", id)
    .not("cover_path", "is", null)
    .select("slug")
    .maybeSingle();
  if (error) return describeDatabaseError(error);
  if (!data) return failed("Add a cover image first.");
  refreshProjects(data.slug);
  return succeeded("Alt text saved.");
}

export async function removeProjectCover(id: string): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  if (!validId(id)) return failed(NOT_FOUND);
  const project = await loadSlugAndCover(supabase, id);
  if (!project) return failed(NOT_FOUND);
  const { error } = await supabase
    .from("projects")
    .update({ cover_path: null, cover_alt: null })
    .eq("id", id);
  if (error) return describeDatabaseError(error);
  await removeStored(supabase, "project-media", [project.cover_path]);
  refreshProjects(project.slug);
  return succeeded("Cover image removed.");
}

// ---------------------------------------------------------------------------
// Gallery: screenshots and diagrams
// ---------------------------------------------------------------------------

export async function addProjectMedia(projectId: string, form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  if (!validId(projectId)) return failed(NOT_FOUND);
  const details = mediaDetailsSchema.safeParse({
    alt_text: formText(form, "alt_text"),
    caption: formText(form, "caption"),
    media_type: formText(form, "media_type"),
  });
  if (!details.success) return failed(CHECK_THE_FORM, fieldErrorsOf(details.error));
  const upload = await readUploadedObject(supabase, "media", form);
  if (!upload) return failed("The uploaded file couldn't be found. Upload it again.");

  const project = await loadSlugAndCover(supabase, projectId);
  if (!project) return failed(NOT_FOUND);
  const { data: last } = await supabase
    .from("project_media")
    .select("sort_order")
    .eq("project_id", projectId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { error } = await supabase.from("project_media").insert({
    project_id: projectId,
    storage_path: upload.path,
    width: upload.width,
    height: upload.height,
    sort_order: (last?.sort_order ?? -1) + 1,
    ...details.data,
  });
  if (error) {
    await removeStored(supabase, "project-media", [upload.path]);
    return describeDatabaseError(error);
  }
  refreshProjects(project.slug);
  return succeeded(details.data.media_type === "diagram" ? "Diagram added." : "Image added.");
}

async function mediaProjectSlug(
  supabase: Awaited<ReturnType<typeof requireAdmin>>["supabase"],
  mediaId: string,
) {
  const { data } = await supabase
    .from("project_media")
    .select("storage_path, projects (slug)")
    .eq("id", mediaId)
    .maybeSingle();
  return data ? { path: data.storage_path, slug: data.projects?.slug ?? null } : null;
}

// ---------------------------------------------------------------------------
// Systems Universe
// ---------------------------------------------------------------------------

/**
 * Saves or clears the project's 3D architecture (plan §7b.6). The same schema
 * as the editor's live check runs here, so an invalid config can't be saved by
 * any route; the database's own check is the last guard.
 */
export async function updateSceneConfig(id: string, form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  if (!validId(id)) return failed(NOT_FOUND);
  const text = formText(form, "scene_config");
  if (text.length > MAX_SCENE_TEXT) {
    return failed(CHECK_THE_FORM, {
      scene_config: ["This is far longer than any pipeline needs."],
    });
  }
  const parsed = parseSceneConfigText(text);
  if (!parsed.ok) return failed(CHECK_THE_FORM, { scene_config: [parsed.errors.join(" ")] });

  const { data, error } = await supabase
    .from("projects")
    .update({ scene_config: parsed.config })
    .eq("id", id)
    .select("slug")
    .maybeSingle();
  if (error) return describeDatabaseError(error);
  if (!data) return failed(NOT_FOUND);
  refreshProjects(data.slug);
  return succeeded(
    parsed.config
      ? "3D architecture saved."
      : "3D architecture removed. In the universe this project now links straight to its case study.",
  );
}

export async function updateProjectMedia(mediaId: string, form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  if (!validId(mediaId)) return failed("That image no longer exists. Reload the page.");
  const details = mediaDetailsSchema.safeParse({
    alt_text: formText(form, "alt_text"),
    caption: formText(form, "caption"),
    media_type: formText(form, "media_type"),
  });
  if (!details.success) return failed(CHECK_THE_FORM, fieldErrorsOf(details.error));
  const media = await mediaProjectSlug(supabase, mediaId);
  if (!media) return failed("That image no longer exists. Reload the page.");

  const { error } = await supabase.from("project_media").update(details.data).eq("id", mediaId);
  if (error) return describeDatabaseError(error);
  refreshProjects(media.slug);
  return succeeded("Image details saved.");
}

export async function removeProjectMedia(mediaId: string): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  if (!validId(mediaId)) return failed("That image no longer exists. Reload the page.");
  const media = await mediaProjectSlug(supabase, mediaId);
  if (!media) return failed("That image no longer exists. Reload the page.");

  const { error } = await supabase.from("project_media").delete().eq("id", mediaId);
  if (error) return describeDatabaseError(error);
  await removeStored(supabase, "project-media", [media.path]);
  refreshProjects(media.slug);
  return succeeded("Image removed.");
}

export async function reorderProjectMedia(
  projectId: string,
  orderedIds: string[],
): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  if (!validId(projectId)) return failed(NOT_FOUND);
  const project = await loadSlugAndCover(supabase, projectId);
  if (!project) return failed(NOT_FOUND);
  const result = await saveOrder(supabase, "project_media", orderedIds);
  if (result.ok) refreshProjects(project.slug);
  return result;
}
