import type { Metadata } from "next";
import { createHash } from "node:crypto";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CircleAlert, CircleCheck, CircleDashed } from "lucide-react";
import { AdminBreadcrumb } from "@/components/admin/admin-breadcrumb";
import { CoverEditor, GalleryEditor } from "@/components/admin/project-media-editor";
import { ProjectForm } from "@/components/admin/project-forms";
import { ProjectStatusActions } from "@/components/admin/project-status-actions";
import { SceneConfigEditor } from "@/components/admin/scene-config-editor";
import {
  AdminMain,
  AdminPageHeader,
  AdminSection,
  AdminSkeleton,
  formatAdminDate,
  StatusBadge,
} from "@/components/admin/ui";
import { missingRequired, publishChecklist } from "@/lib/admin/checklist";
import { idSchema } from "@/lib/admin/schemas";
import { requireAdmin } from "@/lib/auth/admin";
import { publicStorageUrl } from "@/lib/storage";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { updateProject, updateSceneConfig } from "../actions";

export const metadata: Metadata = { title: "Edit project" };

const EDITOR_COLUMNS =
  "id, slug, status, title, category, tagline, summary, ownership, problem, goals, architecture, workflow, decisions, evaluation, limitations, next_steps, lessons, tech_stack, tags, capability_groups, featured, repo_url, demo_url, video_url, evidence_point, cover_path, cover_alt, scene_config, updated_at, published_at, project_media (id, storage_path, media_type, alt_text, caption, sort_order), project_skills (skill_id)" as const;

export default function EditProjectPage({ params }: PageProps<"/admin/projects/[id]">) {
  return (
    <AdminMain>
      <Suspense fallback={<AdminSkeleton rows={6} />}>
        <Editor params={params} />
      </Suspense>
    </AdminMain>
  );
}

async function Editor({ params }: { params: PageProps<"/admin/projects/[id]">["params"] }) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  if (!idSchema.safeParse(id).success) notFound();

  const [projectResult, skillsResult, categoriesResult] = await Promise.all([
    supabase.from("projects").select(EDITOR_COLUMNS).eq("id", id).maybeSingle(),
    supabase.from("skills").select("id, name, category_id").order("sort_order").order("name"),
    supabase.from("skill_categories").select("id, name").order("sort_order").order("name"),
  ]);
  if (projectResult.error || skillsResult.error || categoriesResult.error) {
    throw new Error("The project could not be loaded. Reload to try again.");
  }
  const project = projectResult.data;
  if (!project) notFound();

  const { url } = getSupabasePublicEnv();
  const groupNames = new Map(categoriesResult.data.map((category) => [category.id, category.name]));
  const groupOrder = new Map(categoriesResult.data.map((category, index) => [category.id, index]));
  const skills = [...skillsResult.data]
    .sort((a, b) => (groupOrder.get(a.category_id) ?? 0) - (groupOrder.get(b.category_id) ?? 0))
    .map((skill) => ({
      id: skill.id,
      name: skill.name,
      group: groupNames.get(skill.category_id) ?? "",
    }));
  const media = [...project.project_media]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((item) => ({
      id: item.id,
      url: publicStorageUrl(url, "project-media", item.storage_path),
      alt_text: item.alt_text,
      caption: item.caption,
      media_type: item.media_type,
    }));
  const linkedSkillIds = project.project_skills.map((link) => link.skill_id);
  // Remounts the form only when its own saved values change (showing them as the
  // server normalised them), not after a cover upload or a gallery change, which
  // would otherwise discard unsaved edits.
  const formKey = createHash("sha256")
    .update(
      JSON.stringify([
        project.title,
        project.slug,
        project.category,
        project.tagline,
        project.summary,
        project.ownership,
        project.problem,
        project.goals,
        project.architecture,
        project.workflow,
        project.decisions,
        project.evaluation,
        project.limitations,
        project.next_steps,
        project.lessons,
        project.tech_stack,
        project.tags,
        project.capability_groups,
        project.featured,
        project.repo_url,
        project.demo_url,
        project.video_url,
        project.evidence_point,
        linkedSkillIds,
      ]),
    )
    .digest("hex");
  const checklist = publishChecklist(project);
  const missing = missingRequired(checklist);
  const status =
    project.status === "published" || project.status === "archived" ? project.status : "draft";

  return (
    <>
      <AdminPageHeader
        above={
          <AdminBreadcrumb
            items={[{ label: "Projects", href: "/admin/projects" }, { label: project.title }]}
          />
        }
        title={project.title}
        description={
          <span className="flex flex-wrap items-center gap-3">
            <StatusBadge status={status} />
            <span className="text-text-subtle text-sm">
              Updated {formatAdminDate(project.updated_at)}
              {project.published_at
                ? ` · first published ${formatAdminDate(project.published_at)}`
                : ""}
            </span>
          </span>
        }
        actions={
          <ProjectStatusActions
            id={project.id}
            title={project.title}
            slug={project.slug}
            status={status}
            checklist={checklist}
          />
        }
      />

      {status === "archived" ? (
        <p
          role="status"
          className="border-border bg-surface text-text-muted mt-6 rounded-[var(--radius-control)] border p-4 text-sm"
        >
          This project is archived: hidden everywhere. Restore it as a draft to publish it again.
        </p>
      ) : null}

      <div className="mt-8 grid gap-8 xl:grid-cols-[minmax(0,1fr)_17rem] xl:items-start">
        <div className="grid min-w-0 gap-8">
          <ProjectForm
            key={formKey}
            project={project}
            skills={skills}
            linkedSkillIds={linkedSkillIds}
            action={updateProject.bind(null, project.id)}
          />
          <AdminSection
            id="cover"
            title="Cover image"
            description="Shown on the project card and at the top of the case study."
          >
            <CoverEditor
              projectId={project.id}
              cover={
                project.cover_path && project.cover_alt
                  ? {
                      url: publicStorageUrl(url, "project-media", project.cover_path),
                      alt: project.cover_alt,
                    }
                  : null
              }
            />
          </AdminSection>
          <AdminSection
            id="gallery"
            title="Screenshots and diagrams"
            description="In the order they appear on the case study."
          >
            <GalleryEditor projectId={project.id} media={media} />
          </AdminSection>
          <AdminSection
            id="universe"
            title="3D architecture"
            description="This project's pipeline in the Systems Universe. Optional: without one, the universe links straight to the case study."
          >
            <SceneConfigEditor
              title={project.title}
              initial={project.scene_config ? JSON.stringify(project.scene_config, null, 2) : ""}
              previewHref={`/admin/projects/${project.id}/universe`}
              action={updateSceneConfig.bind(null, project.id)}
            />
          </AdminSection>
        </div>

        <aside aria-labelledby="checklist-heading" className="xl:sticky xl:top-8">
          <div className="border-border bg-surface rounded-[var(--radius-card)] border p-5">
            <h2 id="checklist-heading" className="text-lg font-semibold">
              Publish checklist
            </h2>
            <p className="text-text-subtle mt-1 text-sm">
              {missing.length === 0
                ? "Every required item is done."
                : `${missing.length} required ${missing.length === 1 ? "item" : "items"} left. Saved changes only.`}
            </p>
            <ul className="mt-4 grid gap-2 text-sm">
              {checklist.map((item) => (
                <li key={item.key} className="flex items-start gap-2">
                  {item.done ? (
                    <CircleCheck
                      aria-hidden="true"
                      className="text-accent mt-0.5 size-4 shrink-0"
                    />
                  ) : item.required ? (
                    <CircleAlert
                      aria-hidden="true"
                      className="text-danger mt-0.5 size-4 shrink-0"
                    />
                  ) : (
                    <CircleDashed
                      aria-hidden="true"
                      className="text-text-subtle mt-0.5 size-4 shrink-0"
                    />
                  )}
                  <span className={item.done ? "text-text-muted" : "text-text"}>
                    <span className="sr-only">
                      {item.done ? "Done: " : item.required ? "Required: " : "Recommended: "}
                    </span>
                    {item.label}
                    {!item.done && !item.required ? (
                      <span className="text-text-subtle"> (recommended)</span>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </>
  );
}
