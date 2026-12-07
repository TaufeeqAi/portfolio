import type { Metadata } from "next";
import { Suspense } from "react";
import { MoveButtons } from "@/components/admin/action-buttons";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { EntryRow } from "@/components/admin/entry-row";
import { SkillCategoryForm, SkillForm } from "@/components/admin/skill-forms";
import {
  AdminMain,
  AdminPageHeader,
  AdminSection,
  AdminSkeleton,
  EmptyState,
  StatusBadge,
} from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth/admin";
import {
  createSkill,
  createSkillCategory,
  deleteSkill,
  deleteSkillCategory,
  reorderSkillCategories,
  reorderSkills,
  updateSkill,
  updateSkillCategory,
} from "./actions";

export const metadata: Metadata = { title: "Skills" };

const GROUP_LIMIT = 50;
const SKILL_LIMIT = 500;

export default function SkillsPage() {
  return (
    <AdminMain>
      <Suspense fallback={<AdminSkeleton rows={4} />}>
        <SkillsEditor />
      </Suspense>
    </AdminMain>
  );
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

async function SkillsEditor() {
  const { supabase } = await requireAdmin();
  const [categoriesResult, skillsResult] = await Promise.all([
    supabase
      .from("skill_categories")
      .select("id, slug, name, description, is_visible")
      .order("sort_order")
      .order("name")
      .limit(GROUP_LIMIT),
    supabase
      .from("skills")
      .select("id, category_id, name, context, is_visible, project_skills (count)")
      .order("sort_order")
      .order("name")
      .limit(SKILL_LIMIT),
  ]);
  if (categoriesResult.error || skillsResult.error) {
    throw new Error("Skills could not be loaded. Reload to try again.");
  }
  const categories = categoriesResult.data;
  const skills = skillsResult.data;
  const categoryIds = categories.map((category) => category.id);
  const categoryOptions = categories.map((category) => ({
    value: category.id,
    label: category.name,
  }));

  return (
    <>
      <AdminPageHeader
        title="Skills"
        description="Tools grouped by focus area. Visible ones appear under Technical focus on the homepage, the About page and the résumé, each linked to the case studies that use it. Link tools to a project in its editor."
      />

      {categories.length === 0 ? (
        <div className="mt-8">
          <EmptyState title="No groups yet">Add a group below, then its tools.</EmptyState>
        </div>
      ) : (
        <ol aria-label="Skill groups in page order" className="mt-8 grid gap-8">
          {categories.map((category, index) => {
            const tools = skills.filter((skill) => skill.category_id === category.id);
            const toolIds = tools.map((tool) => tool.id);
            const headingId = `group-${category.id}-heading`;
            return (
              <li key={category.id}>
                <section
                  aria-labelledby={headingId}
                  className="border-border bg-surface overflow-hidden rounded-[var(--radius-card)] border"
                >
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-3 p-5">
                    <div className="min-w-0 flex-1 basis-64">
                      <h2 id={headingId} className="text-xl font-semibold break-words">
                        {category.name}
                      </h2>
                      <p className="text-text-subtle mt-1 text-sm">
                        {plural(tools.length, "tool", "tools")}
                        {category.description ? ` · ${category.description}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={category.is_visible ? "visible" : "hidden"} />
                      <MoveButtons
                        ids={categoryIds}
                        index={index}
                        label={category.name}
                        action={reorderSkillCategories}
                      />
                      <ConfirmAction
                        label="Delete group…"
                        title={`Delete the “${category.name}” group?`}
                        confirmLabel="Delete group and tools"
                        pendingLabel="Deleting…"
                        triggerVariant="quiet"
                        action={deleteSkillCategory.bind(null, category.id)}
                      >
                        <p>
                          The group and its {plural(tools.length, "tool", "tools")} are removed for
                          good, along with their links to case studies. To keep them but hide them,
                          untick “Show on the site” instead.
                        </p>
                      </ConfirmAction>
                    </div>
                  </div>

                  <details className="border-border border-t px-5">
                    <summary className="text-accent hover:text-focus min-h-11 cursor-pointer py-3 text-sm">
                      Edit group<span className="sr-only"> “{category.name}”</span>
                    </summary>
                    <div className="pb-5">
                      <SkillCategoryForm
                        category={category}
                        action={updateSkillCategory.bind(null, category.id)}
                        label={`Edit group ${category.name}`}
                      />
                    </div>
                  </details>

                  {tools.length > 0 ? (
                    <ol aria-label={`Tools in ${category.name}`} className="border-border border-t">
                      {tools.map((tool, toolIndex) => {
                        const links = tool.project_skills[0]?.count ?? 0;
                        return (
                          <EntryRow
                            key={tool.id}
                            name={tool.name}
                            title={tool.name}
                            meta={
                              <>
                                {tool.context ? `${tool.context} · ` : ""}
                                {links > 0
                                  ? `linked to ${plural(links, "case study", "case studies")}`
                                  : "not linked to a case study"}
                              </>
                            }
                            controls={
                              <>
                                <StatusBadge status={tool.is_visible ? "visible" : "hidden"} />
                                <MoveButtons
                                  ids={toolIds}
                                  index={toolIndex}
                                  label={tool.name}
                                  action={reorderSkills}
                                />
                                <ConfirmAction
                                  label="Delete…"
                                  title={`Delete “${tool.name}”?`}
                                  confirmLabel="Delete tool"
                                  pendingLabel="Deleting…"
                                  triggerVariant="quiet"
                                  action={deleteSkill.bind(null, tool.id)}
                                >
                                  <p>
                                    It&apos;s removed for good
                                    {links > 0
                                      ? `, and unlinked from ${plural(links, "case study", "case studies")}`
                                      : ""}
                                    . To keep it but hide it, untick “Show on the site” instead.
                                  </p>
                                </ConfirmAction>
                              </>
                            }
                          >
                            <SkillForm
                              skill={tool}
                              categories={categoryOptions}
                              action={updateSkill.bind(null, tool.id)}
                              label={`Edit ${tool.name}`}
                            />
                          </EntryRow>
                        );
                      })}
                    </ol>
                  ) : null}

                  <div className="border-border bg-bg-soft/40 border-t p-5">
                    <h3 className="text-base font-semibold">Add a tool to {category.name}</h3>
                    <div className="mt-4">
                      <SkillForm
                        skill={null}
                        action={createSkill.bind(null, category.id)}
                        label={`Add a tool to ${category.name}`}
                      />
                    </div>
                  </div>
                </section>
              </li>
            );
          })}
        </ol>
      )}

      <AdminSection title="Add a group" id="add-group" className="mt-10">
        <SkillCategoryForm category={null} action={createSkillCategory} label="Add a group" />
      </AdminSection>
    </>
  );
}
