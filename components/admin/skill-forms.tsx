"use client";

import type { ActionResult } from "@/lib/admin/result";
import { AdminForm, SubmitButton } from "./admin-form";
import { CheckboxField, SelectField, TextArea, TextField } from "./fields";

export type EditableSkillCategory = {
  name: string;
  slug: string;
  description: string;
  is_visible: boolean;
};

export type EditableSkill = {
  name: string;
  context: string;
  is_visible: boolean;
  category_id: string;
};

export function SkillCategoryForm({
  category,
  action,
  label,
}: {
  category: EditableSkillCategory | null;
  action: (form: FormData) => Promise<ActionResult>;
  label: string;
}) {
  return (
    <AdminForm action={action} label={label} resetOnSuccess={!category} className="grid gap-6">
      <div className="grid gap-6 md:grid-cols-2">
        <TextField
          name="name"
          label="Group name"
          required
          maxLength={80}
          defaultValue={category?.name}
          hint="e.g. “Agentic AI”."
        />
        <TextField
          name="slug"
          label="Slug"
          required={Boolean(category)}
          maxLength={40}
          defaultValue={category?.slug}
          hint={
            category
              ? "Used as the group's anchor on the page. Lowercase letters, numbers and hyphens."
              : "Optional: made from the name when left empty."
          }
        />
      </div>
      <TextArea
        name="description"
        label="Description"
        maxLength={500}
        rows={2}
        defaultValue={category?.description}
        hint="One sentence on what you do in this area."
      />
      <CheckboxField
        name="is_visible"
        label="Show on the site"
        defaultChecked={category?.is_visible ?? true}
        hint="A group appears only when it has at least one visible tool."
      />
      <div>
        <SubmitButton>{category ? "Save group" : "Add group"}</SubmitButton>
      </div>
    </AdminForm>
  );
}

export function SkillForm({
  skill,
  categories,
  action,
  label,
}: {
  skill: EditableSkill | null;
  /** Offered as "Group" when editing, so a tool can move. */
  categories?: readonly { value: string; label: string }[];
  action: (form: FormData) => Promise<ActionResult>;
  label: string;
}) {
  return (
    <AdminForm action={action} label={label} resetOnSuccess={!skill} className="grid gap-5">
      <div className="grid gap-5 md:grid-cols-2">
        <TextField
          name="name"
          label="Tool or skill"
          required
          maxLength={80}
          defaultValue={skill?.name}
          hint={skill ? undefined : "e.g. “LangGraph”."}
        />
        {skill && categories ? (
          <SelectField
            name="category_id"
            label="Group"
            defaultValue={skill.category_id}
            options={categories}
          />
        ) : null}
      </div>
      <TextField
        name="context"
        label="Context"
        maxLength={300}
        defaultValue={skill?.context}
        hint="Optional: how you use it, e.g. “stateful multi-agent graphs with checkpoints”."
      />
      <CheckboxField
        name="is_visible"
        label="Show on the site"
        defaultChecked={skill?.is_visible ?? true}
      />
      <div>
        <SubmitButton variant={skill ? "primary" : "secondary"}>
          {skill ? "Save tool" : "Add tool"}
        </SubmitButton>
      </div>
    </AdminForm>
  );
}
