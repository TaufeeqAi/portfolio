import type { Metadata } from "next";
import { AdminBreadcrumb } from "@/components/admin/admin-breadcrumb";
import { ExperienceForm } from "@/components/admin/experience-form";
import { RequireAdmin } from "@/components/admin/require-admin";
import { AdminMain, AdminPageHeader } from "@/components/admin/ui";
import { createExperience } from "../actions";

export const metadata: Metadata = { title: "Add role" };

export default function NewExperiencePage() {
  return (
    <AdminMain>
      <RequireAdmin />
      <AdminPageHeader
        above={
          <AdminBreadcrumb
            items={[{ label: "Experience", href: "/admin/experience" }, { label: "Add role" }]}
          />
        }
        title="Add role"
        description="New roles start as private drafts unless you choose Published."
      />
      <div className="mt-8">
        <ExperienceForm entry={null} action={createExperience} returnTo="/admin/experience" />
      </div>
    </AdminMain>
  );
}
