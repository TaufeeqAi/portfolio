import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Star } from "lucide-react";
import { ActionButton, MoveButtons } from "@/components/admin/action-buttons";
import { buttonClass } from "@/components/admin/styles";
import {
  AdminMain,
  AdminPageHeader,
  AdminSkeleton,
  EmptyState,
  formatAdminDate,
  StatusBadge,
} from "@/components/admin/ui";
import { missingRequired, publishChecklist } from "@/lib/admin/checklist";
import { listAdminProjects, PROJECT_LIST_LIMIT } from "@/lib/admin/data";
import { requireAdmin } from "@/lib/auth/admin";
import { reorderProjects, restoreProject } from "./actions";

export const metadata: Metadata = { title: "Projects" };

export default function ProjectsPage() {
  return (
    <AdminMain>
      <Suspense fallback={<AdminSkeleton rows={5} />}>
        <ProjectList />
      </Suspense>
    </AdminMain>
  );
}

async function ProjectList() {
  const { supabase } = await requireAdmin();
  const projects = await listAdminProjects(supabase);
  const active = projects.filter((project) => project.status !== "archived");
  const archived = projects.filter((project) => project.status === "archived");
  const ids = active.map((project) => project.id);

  return (
    <>
      <AdminPageHeader
        title="Projects"
        description="Published case studies appear on the site in this order. Drafts stay private."
        actions={
          <Link href="/admin/projects/new" className={buttonClass("primary")}>
            New project
          </Link>
        }
      />

      {active.length === 0 ? (
        <div className="mt-8">
          <EmptyState title="No projects yet">
            <Link
              href="/admin/projects/new"
              className="text-accent hover:text-focus underline underline-offset-4"
            >
              Create one
            </Link>{" "}
            to start a case study.
          </EmptyState>
        </div>
      ) : (
        <ol
          aria-label="Projects in site order"
          className="border-border mt-8 overflow-hidden rounded-[var(--radius-card)] border"
        >
          {active.map((project, index) => {
            const missing = missingRequired(publishChecklist(project)).length;
            return (
              <li
                key={project.id}
                className="border-border bg-surface flex flex-wrap items-center gap-x-5 gap-y-3 border-b p-4 last:border-b-0"
              >
                <div className="min-w-0 flex-1 basis-64">
                  <Link
                    href={`/admin/projects/${project.id}`}
                    className="hover:text-accent font-medium"
                  >
                    {project.title}
                  </Link>
                  <p className="text-text-subtle mt-1 font-mono text-xs wrap-anywhere">
                    /projects/{project.slug} · updated {formatAdminDate(project.updated_at)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={project.status === "published" ? "published" : "draft"} />
                  {project.featured ? (
                    <span className="text-secondary inline-flex items-center gap-1 text-xs">
                      <Star aria-hidden="true" className="size-3.5" /> Featured
                    </span>
                  ) : null}
                  {project.status === "draft" ? (
                    <span className="text-text-subtle text-xs">
                      {missing === 0 ? "Ready to publish" : `${missing} to fill before publishing`}
                    </span>
                  ) : null}
                </div>
                <MoveButtons
                  ids={ids}
                  index={index}
                  label={project.title}
                  action={reorderProjects}
                />
              </li>
            );
          })}
        </ol>
      )}

      {archived.length > 0 ? (
        <section aria-labelledby="archived-heading" className="mt-12">
          <h2 id="archived-heading" className="text-xl font-semibold">
            Archived
          </h2>
          <p className="text-text-subtle mt-1 text-sm">Hidden everywhere; restore to edit again.</p>
          <ul className="border-border mt-4 overflow-hidden rounded-[var(--radius-card)] border">
            {archived.map((project) => (
              <li
                key={project.id}
                className="border-border flex flex-wrap items-center gap-4 border-b p-4 last:border-b-0"
              >
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/admin/projects/${project.id}`}
                    className="text-text-muted hover:text-text font-medium"
                  >
                    {project.title}
                  </Link>
                </div>
                <StatusBadge status="archived" />
                <ActionButton
                  action={restoreProject.bind(null, project.id)}
                  pendingLabel="Restoring…"
                >
                  Restore
                </ActionButton>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {projects.length >= PROJECT_LIST_LIMIT ? (
        <p className="text-text-subtle mt-6 text-sm">
          Showing the first {PROJECT_LIST_LIMIT} projects.
        </p>
      ) : null}
    </>
  );
}
