/**
 * Applies pending migrations to the hosted project without putting the
 * connection string in package.json, shell history, or a shell command line.
 *
 *   pnpm db:push --dry-run          show what would be applied
 *   pnpm db:push                    apply pending migrations
 *   pnpm db:push --include-seed     also apply supabase/seed.sql, the first time only:
 *                                   later changes to it need `pnpm db:seed`
 *
 * Extra flags are passed through to `supabase db push`.
 */
import { spawnSync } from "node:child_process";
import { loadEnvLocal } from "./lib/db.mts";
import { supabaseCli } from "./lib/supabase-cli.mts";

loadEnvLocal();
const dbUrl = process.env.SUPABASE_DB_URL;
if (!dbUrl) {
  console.error("SUPABASE_DB_URL is not set in .env.local");
  process.exit(1);
}

const { command, prefixArgs } = supabaseCli();
const result = spawnSync(
  command,
  [...prefixArgs, "db", "push", "--db-url", dbUrl, ...process.argv.slice(2)],
  { stdio: "inherit", shell: false },
);
if (result.error) {
  console.error("Could not run the Supabase CLI:", result.error.message);
  process.exit(1);
}
process.exit(result.status ?? 1);
