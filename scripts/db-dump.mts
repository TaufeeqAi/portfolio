/**
 * Exports the hosted database to backups/<UTC timestamp>/ (gitignored):
 *
 *   schema.sql  structure of the public and private schemas (reference only;
 *               a restore rebuilds structure from supabase/migrations)
 *   data.sql    rows of every public table except admin_users, as INSERTs
 *
 * Storage files (images, résumé PDF) are NOT included. Needs Docker running.
 * The data file contains contact messages: keep backups private.
 * Restore steps: docs/security-model.md, "Backup and restore".
 *
 *   pnpm db:dump
 */
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { loadEnvLocal } from "./lib/db.mts";
import { supabaseCli } from "./lib/supabase-cli.mts";

loadEnvLocal();
const dbUrl = process.env.SUPABASE_DB_URL;
if (!dbUrl) {
  console.error("SUPABASE_DB_URL is not set in .env.local");
  process.exit(1);
}

const dir = path.join("backups", new Date().toISOString().replace(/[:.]/g, "-"));
mkdirSync(dir, { recursive: true });

const { command, prefixArgs } = supabaseCli();
function dump(args: string[]): void {
  const result = spawnSync(command, [...prefixArgs, "db", "dump", "--db-url", dbUrl!, ...args], {
    stdio: "inherit",
    shell: false,
  });
  if (result.error || result.status !== 0) {
    console.error("Dump failed.", result.error?.message ?? "");
    process.exit(1);
  }
}

dump(["--schema", "public,private", "-f", path.join(dir, "schema.sql")]);
dump([
  "--data-only",
  "--schema",
  "public",
  "-x",
  "public.admin_users",
  "-f",
  path.join(dir, "data.sql"),
]);
console.log(`\nBackup written to ${dir}. It may contain contact messages: keep it private.`);
