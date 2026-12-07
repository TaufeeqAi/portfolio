"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ActionResult } from "@/lib/admin/result";
import { AdminForm, SubmitButton } from "./admin-form";
import { CheckboxField, ListField, SelectField, TextArea, TextField } from "./fields";

export type EditableExperience = {
  organization: string;
  role_title: string;
  employment_type: string;
  location: string | null;
  start_date: string;
  end_date: string | null;
  is_current: boolean;
  description: string;
  achievements: string[];
  technologies: string[];
  status: string;
};

export const EMPLOYMENT_TYPE_OPTIONS = [
  { value: "employment", label: "Employment" },
  { value: "internship", label: "Internship" },
  { value: "contract", label: "Contract" },
  { value: "freelance", label: "Freelance" },
  { value: "volunteer", label: "Volunteer" },
  { value: "other", label: "Other" },
] as const;

const STATUS_OPTIONS = [
  { value: "draft", label: "Draft: private" },
  { value: "published", label: "Published: on the Experience page" },
  { value: "archived", label: "Archived: hidden, kept for later" },
] as const;

/**
 * One role. "Current role" clears and disables the end date, matching the
 * database rule (a current role has no end date; a past one needs it).
 */
export function ExperienceForm({
  entry,
  action,
  returnTo,
}: {
  entry: EditableExperience | null;
  action: (form: FormData) => Promise<ActionResult>;
  /** Where to go after a successful save (the list, for a new entry). */
  returnTo?: string;
}) {
  const router = useRouter();
  const [isCurrent, setIsCurrent] = useState(entry?.is_current ?? false);

  return (
    <AdminForm
      action={action}
      label={entry ? "Edit role" : "New role"}
      className="grid max-w-3xl gap-6"
      onSuccess={returnTo ? () => router.push(returnTo) : undefined}
    >
      <div className="grid gap-6 md:grid-cols-2">
        <TextField
          name="role_title"
          label="Role title"
          required
          maxLength={160}
          defaultValue={entry?.role_title}
        />
        <TextField
          name="organization"
          label="Organisation"
          required
          maxLength={160}
          defaultValue={entry?.organization}
        />
        <SelectField
          name="employment_type"
          label="Type"
          defaultValue={entry?.employment_type ?? "employment"}
          options={EMPLOYMENT_TYPE_OPTIONS}
        />
        <TextField
          name="location"
          label="Location"
          maxLength={120}
          defaultValue={entry?.location}
          hint="Optional, e.g. “Remote” or “Manchester, UK”."
        />
        <TextField
          name="start_date"
          label="Start date"
          type="date"
          required
          defaultValue={entry?.start_date}
        />
        <TextField
          name="end_date"
          label="End date"
          type="date"
          defaultValue={entry?.end_date}
          disabled={isCurrent}
          hint={isCurrent ? "Not needed for a current role." : undefined}
        />
      </div>
      <CheckboxField
        name="is_current"
        label="This is my current role"
        defaultChecked={entry?.is_current}
        onCheckedChange={setIsCurrent}
      />
      <TextArea
        name="description"
        label="Description"
        maxLength={5000}
        rows={4}
        defaultValue={entry?.description}
        hint="What the team does and what you own, in two or three sentences."
      />
      <TextArea
        name="achievements"
        label="Achievements"
        rows={5}
        defaultValue={entry?.achievements.join("\n")}
        hint="One per line, up to 12. Specific outcomes beat duties."
      />
      <ListField
        name="technologies"
        label="Technologies"
        defaultValue={entry?.technologies ?? []}
        maxItems={30}
        maxLength={60}
      />
      <SelectField
        name="status"
        label="Status"
        defaultValue={entry?.status ?? "draft"}
        options={STATUS_OPTIONS}
      />
      <div>
        <SubmitButton>{entry ? "Save role" : "Add role"}</SubmitButton>
      </div>
    </AdminForm>
  );
}
