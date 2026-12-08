"use client";

import { useId, useState, type ReactNode } from "react";
import { createProject } from "@/app/admin/(portal)/projects/actions";
import type { ActionResult } from "@/lib/admin/result";
import { slugify } from "@/lib/admin/slug";
import { CAPABILITY_GROUPS, CAPABILITY_LABELS } from "@/lib/content/types";
import { AdminForm, SubmitButton, useAdminForm } from "./admin-form";
import { CheckboxField, CheckboxGroup, ListField, TextArea, TextField } from "./fields";

const PROSE_HINT = "A blank line starts a new paragraph; lines starting with “- ” become a list.";

/** Title first: the slug follows it until the owner edits the slug by hand. */
export function NewProjectForm() {
  const slugId = useId();
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const shownSlug = slugEdited ? slug : slugify(title);

  return (
    <AdminForm action={createProject} label="New project" className="grid max-w-2xl gap-6">
      <TextField
        name="title"
        label="Title"
        required
        maxLength={120}
        onValueChange={setTitle}
        hint="You can change everything later. The project starts as a private draft."
      />
      <div>
        <label htmlFor={slugId} className="text-sm font-medium">
          Slug
        </label>
        <p id={`${slugId}-hint`} className="text-text-subtle mt-1 text-sm">
          The address: /projects/<span className="text-text-muted">{shownSlug || "…"}</span>. Made
          from the title; if it&apos;s taken, a number is added.
        </p>
        <input
          id={slugId}
          name="slug"
          value={shownSlug}
          onChange={(event) => {
            setSlugEdited(true);
            setSlug(event.target.value);
          }}
          maxLength={80}
          autoComplete="off"
          aria-describedby={`${slugId}-hint`}
          className="border-border bg-surface text-text mt-2 block w-full rounded-[var(--radius-control)] border px-3 py-2.5 font-mono text-sm"
        />
      </div>
      <div>
        <SubmitButton pendingLabel="Creating…">Create draft</SubmitButton>
      </div>
    </AdminForm>
  );
}

export type EditableProject = {
  title: string;
  slug: string;
  status: string;
  category: string;
  tagline: string;
  summary: string;
  ownership: string;
  problem: string;
  goals: string;
  architecture: string;
  workflow: string;
  decisions: string;
  evaluation: string;
  limitations: string;
  next_steps: string;
  lessons: string;
  tech_stack: string[];
  tags: string[];
  capability_groups: string[];
  featured: boolean;
  repo_url: string | null;
  demo_url: string | null;
  video_url: string | null;
  evidence_point: string | null;
};

export type SkillOption = { id: string; name: string; group: string };

function FormSection({ title, children }: { title: string; children: ReactNode }) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className="border-border bg-surface grid gap-6 rounded-[var(--radius-card)] border p-5 md:p-6"
    >
      <h2 id={headingId} className="text-xl font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function SaveBar({ published }: { published: boolean }) {
  const { dirty } = useAdminForm();
  return (
    <div
      data-save-bar
      className="border-border bg-bg/90 sticky bottom-0 z-10 -mx-5 flex flex-wrap items-center justify-end gap-4 border-t px-5 py-4 backdrop-blur md:-mx-8 md:px-8"
    >
      <p role="status" className="text-text-subtle text-sm">
        {dirty ? "Unsaved changes" : "All changes saved"}
      </p>
      <SubmitButton>{published ? "Save and update live page" : "Save draft"}</SubmitButton>
    </div>
  );
}

/** The editor's main form. Media and the cover have their own forms below it. */
export function ProjectForm({
  project,
  skills,
  linkedSkillIds,
  action,
}: {
  project: EditableProject;
  skills: SkillOption[];
  linkedSkillIds: string[];
  action: (form: FormData) => Promise<ActionResult>;
}) {
  const published = project.status === "published";
  const required = published ? "Required while published." : "Needed to publish.";

  return (
    <AdminForm action={action} label="Project details" className="grid gap-8">
      <FormSection title="Basics">
        <TextField
          name="title"
          label="Title"
          defaultValue={project.title}
          required
          maxLength={120}
        />
        <TextField
          name="slug"
          label="Slug"
          defaultValue={project.slug}
          required
          maxLength={80}
          hint={
            published
              ? "The live address is /projects/<slug>. Changing it moves the page; old links will 404."
              : "The address once published: /projects/<slug>."
          }
        />
        <div className="grid gap-6 md:grid-cols-2">
          <TextField
            name="category"
            label="Category"
            defaultValue={project.category}
            maxLength={40}
            hint={`Up to three words, e.g. “Voice AI”. ${required}`}
          />
          <TextField
            name="ownership"
            label="Ownership"
            defaultValue={project.ownership}
            maxLength={500}
            hint={`“Solo project”, or what you built in a team. ${required}`}
          />
        </div>
        <TextField
          name="tagline"
          label="Tagline"
          defaultValue={project.tagline}
          maxLength={200}
          hint={`One sentence: what it is and why it matters. ${required}`}
        />
        <TextArea
          name="summary"
          label="Summary"
          defaultValue={project.summary}
          maxLength={2000}
          rows={4}
          hint={`The overview on the card and at the top of the case study. ${required}`}
        />
        <TextField
          name="evidence_point"
          label="Evidence point"
          defaultValue={project.evidence_point}
          maxLength={300}
          hint="Optional. One verifiable fact, shown highlighted. Only claims you can back up."
        />
        <CheckboxGroup
          name="capability_groups"
          legend="Capability groups"
          options={CAPABILITY_GROUPS.map((group) => ({
            value: group,
            label: CAPABILITY_LABELS[group],
          }))}
          defaultValues={project.capability_groups}
          hint="Used by the filters on the work page."
        />
        <CheckboxField
          name="featured"
          label="Featured"
          defaultChecked={project.featured}
          hint="Featured projects get the large card on the home page."
        />
      </FormSection>

      <FormSection title="Case study">
        <TextArea
          name="problem"
          label="Problem and context"
          defaultValue={project.problem}
          maxLength={20000}
          rows={6}
          hint={`${PROSE_HINT} ${required}`}
        />
        <TextArea
          name="goals"
          label="Goals and constraints"
          defaultValue={project.goals}
          maxLength={20000}
          rows={5}
          hint={PROSE_HINT}
        />
        <TextArea
          name="architecture"
          label="Architecture"
          defaultValue={project.architecture}
          maxLength={20000}
          rows={8}
          hint={`Diagrams from the gallery appear above this text. ${required}`}
        />
        <TextArea
          name="workflow"
          label="Agent and workflow design"
          defaultValue={project.workflow}
          maxLength={20000}
          rows={6}
          hint={PROSE_HINT}
        />
        <TextArea
          name="decisions"
          label="Key technical decisions"
          defaultValue={project.decisions}
          maxLength={20000}
          rows={6}
          hint="Each decision with the alternatives and the trade-off."
        />
        <TextArea
          name="evaluation"
          label="Evaluation and evidence"
          defaultValue={project.evaluation}
          maxLength={20000}
          rows={6}
          hint={`How it was tested. Write “Not formally evaluated yet” when that's the truth; no unsupported metrics. ${required}`}
        />
        <TextArea
          name="limitations"
          label="Limitations"
          defaultValue={project.limitations}
          maxLength={20000}
          rows={5}
          hint={required}
        />
        <TextArea
          name="next_steps"
          label="Next steps"
          defaultValue={project.next_steps}
          maxLength={20000}
          rows={4}
          hint={`What would come next, following from the limitations: plans, not claims. ${PROSE_HINT}`}
        />
        <TextArea
          name="lessons"
          label="Lessons"
          defaultValue={project.lessons}
          maxLength={20000}
          rows={4}
          hint={PROSE_HINT}
        />
      </FormSection>

      <FormSection title="Technologies and tags">
        <ListField
          name="tech_stack"
          label="Technologies"
          defaultValue={project.tech_stack}
          maxItems={30}
          maxLength={60}
          hint={`In order of importance: the first few show on cards. At least one is ${published ? "required while published" : "needed to publish"}.`}
        />
        <ListField
          name="tags"
          label="Tags"
          defaultValue={project.tags}
          maxItems={12}
          maxLength={40}
          hint="Searchable keywords, e.g. MCP, voice, RAG."
        />
      </FormSection>

      <FormSection title="Links">
        <div className="grid gap-6 md:grid-cols-2">
          <TextField
            name="repo_url"
            label="Repository"
            type="url"
            inputMode="url"
            defaultValue={project.repo_url}
            maxLength={500}
            placeholder="https://github.com/…"
          />
          <TextField
            name="demo_url"
            label="Live demo"
            type="url"
            inputMode="url"
            defaultValue={project.demo_url}
            maxLength={500}
            placeholder="https://…"
          />
        </div>
        <TextField
          name="video_url"
          label="Video walkthrough"
          type="url"
          inputMode="url"
          defaultValue={project.video_url}
          maxLength={500}
          placeholder="https://…"
          hint="Full https:// addresses only."
        />
      </FormSection>

      <FormSection title="Skills it demonstrates">
        {skills.length === 0 ? (
          <p className="text-text-muted text-sm">
            No skills yet. Add them under Skills, then link them here.
          </p>
        ) : (
          <CheckboxGroup
            name="skill_ids"
            legend="Skills"
            options={skills.map((skill) => ({
              value: skill.id,
              label: skill.name,
              detail: skill.group,
            }))}
            defaultValues={linkedSkillIds}
            hint="Each ticked skill links to this case study in the technical focus (home and About), once published."
          />
        )}
      </FormSection>

      <SaveBar published={published} />
    </AdminForm>
  );
}
