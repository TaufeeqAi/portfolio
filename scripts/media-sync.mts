/**
 * Uploads the media library (content/media) to the project galleries. Each image
 * goes to the project-media bucket under a name derived from its content, and
 * gets a project_media row with its alt text, caption and size. Idempotent: an
 * image that is already attached is skipped, and media added in the admin
 * portal are never touched.
 *
 *   pnpm media:sync --dry-run      show what would be added to the hosted project
 *   pnpm media:sync                add it (needs SUPABASE_SECRET_KEY in .env.local)
 *   pnpm media:sync --local        the same against the local stack
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { MEDIA } from "../content/media/manifest.mts";
import { loadEnvLocal } from "./lib/db.mts";
import { imageSize } from "./lib/image-size.mts";
import { checkManifest, mediaObjectName } from "./lib/media.mts";
import { readLocalStack } from "./lib/supabase-cli.mts";

const MEDIA_DIR = path.join(import.meta.dirname, "..", "content", "media");
const BUCKET = "project-media";

const args = process.argv.slice(2);
const local = args.includes("--local");
const dryRun = args.includes("--dry-run");

function readMedia(file: string): Uint8Array | null {
  try {
    return readFileSync(path.join(MEDIA_DIR, file));
  } catch {
    return null;
  }
}

function target(): { url: string; key: string; label: string } {
  if (local) {
    const stack = readLocalStack();
    if (!stack) throw new Error("The local stack isn't running. Start it with `pnpm db:start`.");
    return { url: stack.apiUrl, key: stack.secretKey, label: "the local stack" };
  }
  loadEnvLocal();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local.");
  }
  return { url, key, label: "the hosted project" };
}

const problems = checkManifest(MEDIA, readMedia);
if (problems.length > 0) {
  console.error(`The media manifest has ${problems.length} problem(s):`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}

const { url, key, label } = target();
const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});
console.log(`${dryRun ? "Dry run against" : "Syncing to"} ${label}.`);

let failures = 0;
let added = 0;
for (const entry of MEDIA) {
  const bytes = readMedia(entry.file)!;
  const size = imageSize(bytes)!;
  const name = mediaObjectName(entry, bytes);

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id")
    .eq("slug", entry.project)
    .maybeSingle();
  if (projectError || !project) {
    console.error(`  missing  ${entry.file}: no project "${entry.project}"`);
    failures += 1;
    continue;
  }

  // A failed lookup must not read as "not attached", or a rerun would add the image twice.
  const { data: attached, error: lookupError } = await supabase
    .from("project_media")
    .select("id")
    .eq("storage_path", name)
    .limit(1)
    .maybeSingle();
  if (lookupError) {
    console.error(`  failed   ${entry.file}: could not check the gallery (${lookupError.message})`);
    failures += 1;
    continue;
  }
  if (attached) {
    console.log(`  present  ${entry.file}`);
    continue;
  }
  if (dryRun) {
    console.log(`  add      ${entry.file} → ${entry.project} (${size.width}×${size.height})`);
    continue;
  }

  // An object left by an earlier run that failed before its row was written is reused.
  const stored = await supabase.storage.from(BUCKET).info(name);
  const uploadedNow = Boolean(stored.error);
  if (uploadedNow) {
    const { error } = await supabase.storage.from(BUCKET).upload(name, bytes, {
      contentType: size.type,
      cacheControl: "31536000",
      upsert: false,
    });
    if (error) {
      console.error(`  failed   ${entry.file}: upload refused (${error.message})`);
      failures += 1;
      continue;
    }
  }

  const { data: last } = await supabase
    .from("project_media")
    .select("sort_order")
    .eq("project_id", project.id)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error: insertError } = await supabase.from("project_media").insert({
    project_id: project.id,
    storage_path: name,
    media_type: entry.kind,
    alt_text: entry.alt.trim(),
    caption: entry.caption,
    width: size.width,
    height: size.height,
    sort_order: (last?.sort_order ?? -1) + 1,
  });
  if (insertError) {
    if (uploadedNow) await supabase.storage.from(BUCKET).remove([name]);
    console.error(`  failed   ${entry.file}: ${insertError.message}`);
    failures += 1;
    continue;
  }
  console.log(`  added    ${entry.file} → ${entry.project}`);
  added += 1;
}

if (!dryRun) console.log(`${added} added.`);
if (failures > 0) {
  console.error(`${failures} image(s) could not be synced.`);
  process.exit(1);
}
