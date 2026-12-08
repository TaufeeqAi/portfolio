/**
 * Exports the hosted project to backups/<UTC timestamp>/ (gitignored):
 *
 *   schema.sql   structure of the public and private schemas (reference only;
 *                a restore rebuilds structure from supabase/migrations)
 *   data.sql     rows of every public table except admin_users, as INSERTs
 *   storage/     every uploaded file (images, the résumé PDF) in
 *                <bucket>/<name> folders, with a manifest.json of what was saved
 *
 * The database part needs Docker running. Read-only on the hosted project.
 * The data file contains contact messages: keep backups private.
 * Restore steps: docs/recovery.md.
 *
 *   pnpm db:dump
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { connect, loadEnvLocal, redact } from "./lib/db.mts";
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

type StoredObject = { bucket: string; name: string; bytes: number | null; type: string | null };

/**
 * Uploaded files live only in Storage; a database dump holds just their names.
 * The list of files comes from the database, and each one is then fetched the
 * way a visitor's browser fetches it (both buckets are public).
 */
async function dumpStorage(): Promise<{ saved: number; failed: string[] }> {
  const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!projectUrl) throw new Error("NEXT_PUBLIC_SUPABASE_URL is not set in .env.local");
  const client = await connect({ local: false });
  let objects: StoredObject[];
  try {
    const { rows } = await client.query<StoredObject>(
      `select o.bucket_id as bucket, o.name,
              (o.metadata->>'size')::int as bytes, o.metadata->>'mimetype' as type
         from storage.objects o
         join storage.buckets b on b.id = o.bucket_id
        where b.public
        order by 1, 2`,
    );
    objects = rows;
  } finally {
    await client.end();
  }

  const root = path.resolve(dir, "storage");
  mkdirSync(root, { recursive: true });
  const failed: string[] = [];
  for (const object of objects) {
    const label = `${object.bucket}/${object.name}`;
    const target = path.resolve(root, object.bucket, object.name);
    // A stored name must never lead outside the backup folder.
    if (!target.startsWith(root + path.sep)) {
      failed.push(`${label}: unexpected name`);
      continue;
    }
    const encoded = [object.bucket, ...object.name.split("/")].map(encodeURIComponent).join("/");
    try {
      const response = await fetch(new URL(`/storage/v1/object/public/${encoded}`, projectUrl), {
        signal: AbortSignal.timeout(60_000),
      });
      if (!response.ok) {
        failed.push(`${label}: answered ${response.status}`);
        continue;
      }
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, Buffer.from(await response.arrayBuffer()));
    } catch (error) {
      failed.push(`${label}: ${error instanceof Error ? error.message : "could not be fetched"}`);
    }
  }
  writeFileSync(path.join(root, "manifest.json"), `${JSON.stringify(objects, null, 2)}\n`);
  return { saved: objects.length - failed.length, failed };
}

try {
  const { saved, failed } = await dumpStorage();
  console.log(`\n${saved} uploaded file(s) saved to ${path.join(dir, "storage")}.`);
  for (const problem of failed) console.error(`FAIL  ${problem}`);
  if (failed.length > 0) process.exitCode = 1;
} catch (error) {
  console.error("Saving the uploaded files failed.", redact(String(error)));
  process.exitCode = 1;
}
console.log(`\nBackup written to ${dir}. It may contain contact messages: keep it private.`);
