/** Same rule as the database (projects_slug_format, skill_categories.slug). */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * A URL slug from free text: accents dropped, "&" spelled out, anything else
 * that isn't a letter or digit becomes a single hyphen.
 * slugify("Multi-Agentic PDF RAG") === "multi-agentic-pdf-rag"
 */
export function slugify(input: string, maxLength = 80): string {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maxLength)
    .replace(/-+$/g, "");
}

/**
 * `base`, or `base-2`, `base-3`, … whichever is free. The suffix is kept within
 * `maxLength` by shortening the base.
 */
export function uniqueSlug(base: string, taken: Iterable<string>, maxLength = 80): string {
  const used = new Set(taken);
  const root = base || "untitled";
  if (!used.has(root)) return root;
  for (let n = 2; ; n++) {
    const suffix = `-${n}`;
    const candidate = `${root.slice(0, maxLength - suffix.length).replace(/-+$/g, "")}${suffix}`;
    if (!used.has(candidate)) return candidate;
  }
}
