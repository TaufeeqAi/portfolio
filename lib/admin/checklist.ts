/**
 * The publish checklist. Required items mirror the database's
 * `projects_publishable` constraint exactly (a unit test keeps them in step), so
 * the UI never offers a publish the database would refuse. Recommended items
 * don't block publishing.
 */
export type ChecklistInput = {
  category: string;
  tagline: string;
  summary: string;
  ownership: string;
  problem: string;
  architecture: string;
  evaluation: string;
  limitations: string;
  tech_stack: string[];
  capability_groups: string[];
  cover_path: string | null;
  cover_alt: string | null;
  repo_url: string | null;
  demo_url: string | null;
};

export type ChecklistItem = {
  key: string;
  label: string;
  done: boolean;
  required: boolean;
};

const filled = (value: string) => value.trim().length > 0;

export function publishChecklist(project: ChecklistInput): ChecklistItem[] {
  return [
    { key: "category", label: "Category", done: filled(project.category), required: true },
    { key: "tagline", label: "Tagline", done: filled(project.tagline), required: true },
    { key: "summary", label: "Summary", done: filled(project.summary), required: true },
    {
      key: "ownership",
      label: "Ownership statement",
      done: filled(project.ownership),
      required: true,
    },
    { key: "problem", label: "Problem and context", done: filled(project.problem), required: true },
    {
      key: "architecture",
      label: "Architecture",
      done: filled(project.architecture),
      required: true,
    },
    {
      key: "evaluation",
      label: "Evaluation (or “Not formally evaluated yet”)",
      done: filled(project.evaluation),
      required: true,
    },
    {
      key: "limitations",
      label: "Limitations",
      done: filled(project.limitations),
      required: true,
    },
    {
      key: "tech_stack",
      label: "At least one technology",
      done: project.tech_stack.length > 0,
      required: true,
    },
    {
      key: "cover",
      label: "Cover image with alt text",
      done: Boolean(project.cover_path && project.cover_alt),
      required: false,
    },
    {
      key: "capability_groups",
      label: "A capability group, so filters find it",
      done: project.capability_groups.length > 0,
      required: false,
    },
    {
      key: "links",
      label: "A repository or demo link",
      done: Boolean(project.repo_url || project.demo_url),
      required: false,
    },
  ];
}

export function missingRequired(items: ChecklistItem[]): ChecklistItem[] {
  return items.filter((item) => item.required && !item.done);
}
