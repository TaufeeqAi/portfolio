import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminBreadcrumb } from "@/components/admin/admin-breadcrumb";
import { ExperienceForm } from "@/components/admin/experience-form";
import { AdminMain, AdminPageHeader, AdminSkeleton, StatusBadge } from "@/components/admin/ui";
import { idSchema } from "@/lib/admin/schemas";
import { requireAdmin } from "@/lib/auth/admin";
import { updateExperience } from "../actions";

export const metadata: Metadata = { title: "Edit role" };

export default function EditExperiencePage({ params }: PageProps<"/admin/experience/[id]">) {
  return (
    <AdminMain>
      <Suspense fallback={<AdminSkeleton rows={5} />}>
        <Editor params={params} />
      </Suspense>
    </AdminMain>
  );
}

async function Editor({ params }: { params: PageProps<"/admin/experience/[id]">["params"] }) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  if (!idSchema.safeParse(id).success) notFound();
  const { data: entry, error } = await supabase
    .from("experience")
    .select(
      "organization, role_title, employment_type, location, start_date, end_date, is_current, description, achievements, technologies, status",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("The role could not be loaded. Reload to try again.");
  if (!entry) notFound();

  return (
    <>
      <AdminPageHeader
        above={
          <AdminBreadcrumb
            items={[{ label: "Experience", href: "/admin/experience" }, { label: "Edit role" }]}
          />
        }
        title={
          <>
            {entry.role_title}
            <span className="text-text-muted"> · {entry.organization}</span>
          </>
        }
        actions={
          <StatusBadge
            status={
              entry.status === "published"
                ? "published"
                : entry.status === "archived"
                  ? "archived"
                  : "draft"
            }
          />
        }
      />
      <div className="mt-8">
        <ExperienceForm entry={entry} action={updateExperience.bind(null, id)} />
      </div>
    </>
  );
}
