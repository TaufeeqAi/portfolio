"use client";

import type { ActionResult } from "@/lib/admin/result";
import { AdminForm, SubmitButton } from "./admin-form";
import { CheckboxField, TextArea, TextField } from "./fields";

export type EditableEducation = {
  institution: string;
  qualification: string;
  field: string | null;
  location: string | null;
  start_date: string | null;
  end_date: string | null;
  details: string;
  is_visible: boolean;
};

export function EducationForm({
  entry,
  action,
  label,
}: {
  entry: EditableEducation | null;
  action: (form: FormData) => Promise<ActionResult>;
  label: string;
}) {
  return (
    <AdminForm action={action} label={label} resetOnSuccess={!entry} className="grid gap-6">
      <div className="grid gap-6 md:grid-cols-2">
        <TextField
          name="qualification"
          label="Qualification"
          required
          maxLength={200}
          defaultValue={entry?.qualification}
          hint="e.g. “BSc (Hons) Computer Science”."
        />
        <TextField
          name="institution"
          label="Institution"
          required
          maxLength={200}
          defaultValue={entry?.institution}
        />
        <TextField
          name="field"
          label="Field or specialism"
          maxLength={200}
          defaultValue={entry?.field}
          hint="Optional; shown after the qualification."
        />
        <TextField
          name="location"
          label="Location"
          maxLength={120}
          defaultValue={entry?.location}
        />
        <TextField
          name="start_date"
          label="Start date"
          type="date"
          defaultValue={entry?.start_date}
        />
        <TextField
          name="end_date"
          label="End date"
          type="date"
          defaultValue={entry?.end_date}
          hint="Leave empty while studying."
        />
      </div>
      <TextArea
        name="details"
        label="Details"
        maxLength={2000}
        rows={3}
        defaultValue={entry?.details}
        hint="Optional: dissertation, notable modules, grade."
      />
      <CheckboxField
        name="is_visible"
        label="Show on the site"
        defaultChecked={entry?.is_visible ?? true}
        hint="Hidden entries are kept here but left off the About page and the résumé."
      />
      <div>
        <SubmitButton>{entry ? "Save" : "Add qualification"}</SubmitButton>
      </div>
    </AdminForm>
  );
}
