import type { Metadata } from "next";
import { Suspense } from "react";
import { MoveButtons } from "@/components/admin/action-buttons";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { EducationForm } from "@/components/admin/education-form";
import { EntryRow } from "@/components/admin/entry-row";
import {
  AdminMain,
  AdminPageHeader,
  AdminSection,
  AdminSkeleton,
  EmptyState,
  StatusBadge,
} from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth/admin";
import { formatMonthRange } from "@/lib/dates";
import { createEducation, deleteEducation, reorderEducation, updateEducation } from "./actions";

export const metadata: Metadata = { title: "Education" };

const LIST_LIMIT = 100;

export default function EducationPage() {
  return (
    <AdminMain>
      <Suspense fallback={<AdminSkeleton rows={3} />}>
        <EducationList />
      </Suspense>
    </AdminMain>
  );
}

async function EducationList() {
  const { supabase } = await requireAdmin();
  const { data: entries, error } = await supabase
    .from("education")
    .select(
      "id, institution, qualification, field, location, start_date, end_date, details, is_visible",
    )
    .order("sort_order")
    .order("end_date", { ascending: false, nullsFirst: true })
    .limit(LIST_LIMIT);
  if (error) throw new Error("Education could not be loaded. Reload to try again.");
  const ids = entries.map((entry) => entry.id);

  return (
    <>
      <AdminPageHeader
        title="Education"
        description="Visible entries appear on the About page and the résumé, in this order."
      />

      {entries.length === 0 ? (
        <div className="mt-8">
          <EmptyState title="No education entries yet">Add your degree below.</EmptyState>
        </div>
      ) : (
        <ol
          aria-label="Education in page order"
          className="border-border mt-8 overflow-hidden rounded-[var(--radius-card)] border"
        >
          {entries.map((entry, index) => {
            const name = `${entry.qualification}, ${entry.institution}`;
            return (
              <EntryRow
                key={entry.id}
                name={name}
                title={
                  <>
                    {entry.qualification}
                    <span className="text-text-muted"> · {entry.institution}</span>
                  </>
                }
                meta={
                  <span className="font-mono text-xs">
                    {formatMonthRange(entry.start_date, entry.end_date) || "No dates"}
                  </span>
                }
                controls={
                  <>
                    <StatusBadge status={entry.is_visible ? "visible" : "hidden"} />
                    <MoveButtons
                      ids={ids}
                      index={index}
                      label={entry.qualification}
                      action={reorderEducation}
                    />
                    <ConfirmAction
                      label="Delete…"
                      title="Delete this entry?"
                      confirmLabel="Delete entry"
                      pendingLabel="Deleting…"
                      triggerVariant="quiet"
                      action={deleteEducation.bind(null, entry.id)}
                    >
                      <p>
                        “{name}” is removed for good. To keep it but leave it off the site, untick
                        “Show on the site” instead.
                      </p>
                    </ConfirmAction>
                  </>
                }
              >
                <EducationForm
                  entry={entry}
                  action={updateEducation.bind(null, entry.id)}
                  label={`Edit ${name}`}
                />
              </EntryRow>
            );
          })}
        </ol>
      )}

      <AdminSection title="Add a qualification" id="add-education" className="mt-10">
        <EducationForm entry={null} action={createEducation} label="Add a qualification" />
      </AdminSection>
    </>
  );
}
