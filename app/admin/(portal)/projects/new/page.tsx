import type { Metadata } from "next";
import { AdminBreadcrumb } from "@/components/admin/admin-breadcrumb";
import { NewProjectForm } from "@/components/admin/project-forms";
import { RequireAdmin } from "@/components/admin/require-admin";
import { AdminMain, AdminPageHeader } from "@/components/admin/ui";

export const metadata: Metadata = { title: "New project" };

/** The form needs no data, so the page is static; RequireAdmin still checks access. */
export default function NewProjectPage() {
  return (
    <AdminMain>
      <RequireAdmin />
      <AdminPageHeader
        above={
          <AdminBreadcrumb
            items={[{ label: "Projects", href: "/admin/projects" }, { label: "New" }]}
          />
        }
        title="New project"
        description="Give it a title to create a private draft, then fill in the case study."
      />
      <div className="mt-8">
        <NewProjectForm />
      </div>
    </AdminMain>
  );
}
