"use client";

import type { ActionResult } from "@/lib/admin/result";
import { AdminForm, SubmitButton } from "./admin-form";
import { CheckboxField, SelectField, TextField } from "./fields";

export type EditableSocialLink = {
  label: string;
  url: string;
  icon_key: string;
  is_visible: boolean;
};

export const SOCIAL_ICON_OPTIONS = [
  { value: "github", label: "GitHub" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "email", label: "Email" },
  { value: "x", label: "X" },
  { value: "website", label: "Website" },
  { value: "other", label: "Other" },
] as const;

export function SocialLinkForm({
  link,
  action,
  label,
}: {
  link: EditableSocialLink | null;
  action: (form: FormData) => Promise<ActionResult>;
  label: string;
}) {
  return (
    <AdminForm action={action} label={label} resetOnSuccess={!link} className="grid gap-6">
      <div className="grid gap-6 md:grid-cols-2">
        <TextField
          name="label"
          label="Label"
          required
          maxLength={60}
          defaultValue={link?.label}
          hint="What visitors see, e.g. “GitHub”."
        />
        <SelectField
          name="icon_key"
          label="Icon"
          defaultValue={link?.icon_key ?? "website"}
          options={SOCIAL_ICON_OPTIONS}
        />
      </div>
      <TextField
        name="url"
        label="Address"
        required
        type="url"
        inputMode="url"
        maxLength={500}
        defaultValue={link?.url}
        placeholder="https://"
        hint="A full https:// address, or mailto: followed by an email address."
      />
      <CheckboxField
        name="is_visible"
        label="Show on the site"
        defaultChecked={link?.is_visible ?? true}
        hint="Visible links appear in the footer, on the Contact page and on the résumé."
      />
      <div>
        <SubmitButton>{link ? "Save link" : "Add link"}</SubmitButton>
      </div>
    </AdminForm>
  );
}
