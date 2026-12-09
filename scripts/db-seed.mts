/**
 * Runs supabase/seed.sql against the hosted project, in one transaction.
 *
 *   pnpm db:seed --dry-run    run it, report what would change, roll it back
 *   pnpm db:seed              run it and keep the changes
 *   add --local               the same against the local stack
 *
 * Why this exists: `supabase db push --include-seed` runs the seed only the
 * first time. Once the file is recorded as applied, a changed seed is not run
 * again; the CLI only updates the recorded hash. Case-study text added to the
 * seed later therefore never reached the hosted project.
 *
 * The seed is written to be re-run: it inserts missing rows and fills only
 * empty fields, so text edited in the admin area is kept, and it never changes
 * a project's status. Pages refresh on their own within the hour; publishing
 * or saving anything in the admin area refreshes them at once.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { connect, redact } from "./lib/db.mts";

const dryRun = process.argv.includes("--dry-run");
const local = process.argv.includes("--local");
const seed = readFileSync(path.join(import.meta.dirname, "..", "supabase", "seed.sql"), "utf8");

const TABLES = [
  "profile",
  "site_settings",
  "social_links",
  "education",
  "skill_categories",
  "skills",
  "projects",
  "project_skills",
] as const;

const TEXT_FIELDS = [
  "summary",
  "ownership",
  "problem",
  "goals",
  "architecture",
  "workflow",
  "evaluation",
  "limitations",
  "next_steps",
  "decisions",
] as const;

type Snapshot = {
  rows: Record<string, number>;
  projects: Map<string, { status: string; filled: number; pipeline: boolean }>;
};

type Queryable = Awaited<ReturnType<typeof connect>>;

async function snapshot(client: Queryable): Promise<Snapshot> {
  const rows: Record<string, number> = {};
  for (const table of TABLES) {
    const { rows: result } = await client.query<{ n: number }>(
      `select count(*)::int as n from public.${table}`,
    );
    rows[table] = result[0]!.n;
  }
  const filled = TEXT_FIELDS.map((field) => `(${field} <> '')::int`).join(" + ");
  const { rows: projects } = await client.query<{
    slug: string;
    status: string;
    filled: number;
    pipeline: boolean;
  }>(
    `select slug, status, (${filled})::int as filled, scene_config is not null as pipeline
       from public.projects order by sort_order, slug`,
  );
  return {
    rows,
    projects: new Map(projects.map(({ slug, ...rest }) => [slug, rest])),
  };
}

const client = await connect({ local });
console.log(
  `${dryRun ? "Dry run" : "Seeding"} against the ${local ? "local stack" : "hosted project"}.\n`,
);

try {
  await client.query("begin");
  const before = await snapshot(client);
  await client.query(seed);
  const after = await snapshot(client);

  console.log("Rows per table:");
  for (const table of TABLES) {
    const added = after.rows[table]! - before.rows[table]!;
    console.log(
      `  ${table.padEnd(17)} ${String(before.rows[table]).padStart(3)} → ${String(after.rows[table]).padStart(3)}${added ? `  (+${added})` : ""}`,
    );
  }

  console.log(`\nCase-study text fields filled (of ${TEXT_FIELDS.length}), and status:`);
  for (const [slug, now] of after.projects) {
    const was = before.projects.get(slug);
    const fields = was ? `${was.filled} → ${now.filled}` : `new, ${now.filled}`;
    const pipeline = now.pipeline && !was?.pipeline ? ", 3D pipeline added" : "";
    const status = was && was.status !== now.status ? `${was.status} → ${now.status}` : now.status;
    console.log(`  ${slug.padEnd(22)} ${fields.padEnd(9)} ${status}${pipeline}`);
  }

  const changedStatus = [...after.projects].filter(
    ([slug, now]) => before.projects.get(slug) && before.projects.get(slug)!.status !== now.status,
  );
  if (changedStatus.length > 0)
    throw new Error("the seed changed a project's status; nothing kept");

  if (dryRun) {
    await client.query("rollback");
    console.log("\nDry run: rolled back, nothing changed. Run `pnpm db:seed` to keep it.");
  } else {
    await client.query("commit");
    console.log(
      "\nDone. Publish the case studies in Admin → Projects; that also refreshes the public pages.",
    );
  }
} catch (error) {
  await client.query("rollback").catch(() => {});
  console.error(`\nSeeding failed, nothing changed: ${redact(String(error))}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
