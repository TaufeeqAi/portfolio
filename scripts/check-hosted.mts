/**
 * Verifies the hosted project's public attack surface using only the
 * publishable key — exactly what any visitor (or attacker) has.
 *
 *   pnpm check:hosted
 *
 * Exits non-zero if any check fails. Read-only: it never creates users or data
 * that could persist (write attempts are expected to be rejected).
 */
import { createClient } from "@supabase/supabase-js";
import { loadEnvLocal } from "./lib/db.mts";

// The two public values come from .env.local, or from the environment where
// there is no such file (the scheduled check in .github/workflows/live-check.yml).
try {
  loadEnvLocal();
} catch {
  // No .env.local: the environment has to provide them.
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) {
  console.error(
    "NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY missing (.env.local or the environment)",
  );
  process.exit(1);
}

const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const results: { name: string; ok: boolean; detail: string }[] = [];
const check = (name: string, ok: boolean, detail: string) => results.push({ name, ok, detail });

// 1. Auth settings: nobody can create an account, but email login stays on for the owner.
const settingsResponse = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } });
const settings = (await settingsResponse.json()) as {
  disable_signup?: boolean;
  external?: { email?: boolean };
};
check(
  "public sign-up disabled",
  settings.disable_signup === true,
  `disable_signup=${String(settings.disable_signup)}`,
);
check(
  "email login enabled (the owner signs in with it)",
  settings.external?.email === true,
  `external.email=${String(settings.external?.email)}`,
);

// 2. Anonymous reads return published content only.
const projects = await supabase.from("projects").select("slug, status");
const nonPublished = (projects.data ?? []).filter((p) => p.status !== "published");
check(
  "anon sees only published projects",
  !projects.error && nonPublished.length === 0,
  projects.error
    ? projects.error.message
    : `${projects.data?.length ?? 0} visible, ${nonPublished.length} non-published`,
);

// The Systems Universe reads each published project's pipeline (column added for /universe).
const scenes = await supabase.from("projects").select("slug, scene_config");
check(
  "anon can read published 3D architectures",
  !scenes.error,
  scenes.error?.code === "42703"
    ? "scene_config is missing: push the migrations (pnpm db:push)"
    : (scenes.error?.message ??
        `${(scenes.data ?? []).filter((row) => row.scene_config !== null).length} with a pipeline`),
);

const profile = await supabase.from("profile").select("name");
check(
  "anon can read the profile",
  !profile.error,
  profile.error?.message ?? `${profile.data?.length} row(s)`,
);

// 3. Private tables are not readable at all.
for (const table of ["contact_messages", "admin_users"] as const) {
  const { error } = await supabase.from(table).select("*").limit(1);
  check(`anon cannot read ${table}`, error?.code === "42501", error ? `${error.code}` : "READABLE");
}

// 4. Writes are rejected.
const insert = await supabase
  .from("projects")
  .insert({ slug: "check-hosted-probe", title: "Probe" });
check(
  "anon cannot insert projects",
  Boolean(insert.error),
  insert.error?.code ?? "INSERT SUCCEEDED",
);

const inbox = await supabase
  .from("contact_messages")
  .insert({ name: "Probe", email: "probe@example.com", message: "probe" });
check(
  "anon cannot write to the inbox",
  Boolean(inbox.error),
  inbox.error?.code ?? "INSERT SUCCEEDED",
);

// 5. Admin-only functions refuse anonymous callers (and exist: the CMS needs them).
const reorder = await supabase.rpc("reorder_rows", {
  target_table: "projects",
  ordered_ids: ["00000000-0000-0000-0000-000000000000"],
});
check(
  "anon cannot reorder content",
  reorder.error?.code === "42501",
  reorder.error?.code === "PGRST202"
    ? "reorder_rows is missing: push the migrations (pnpm db:push)"
    : (reorder.error?.code ?? "REORDER SUCCEEDED"),
);
const contact = await supabase.rpc("submit_contact_message", {
  p_name: "Probe",
  p_email: "probe@example.com",
  p_message: "probe",
  p_sender: "a".repeat(43),
});
check(
  "anon cannot call the contact form's insert",
  contact.error?.code === "42501",
  contact.error?.code === "PGRST202"
    ? "submit_contact_message is missing: push the migrations (pnpm db:push)"
    : (contact.error?.code ?? "CALL SUCCEEDED"),
);
const access = await supabase.rpc("admin_access");
check(
  "anon cannot ask for admin access",
  access.error?.code === "42501",
  access.error?.code === "PGRST202"
    ? "admin_access is missing: push the migrations (pnpm db:push)"
    : (access.error?.code ?? "CALL SUCCEEDED"),
);

// 6. Storage: no anonymous upload or listing.
const upload = await supabase.storage
  .from("project-media")
  .upload("check-hosted/probe.png", new Blob(["x"], { type: "image/png" }));
check(
  "anon cannot upload media",
  Boolean(upload.error),
  upload.error?.message ?? "UPLOAD SUCCEEDED",
);

const listing = await supabase.storage.from("project-media").list();
check(
  "anon cannot list media",
  Boolean(listing.error) || (listing.data?.length ?? 0) === 0,
  listing.error?.message ?? `${listing.data?.length ?? 0} object(s) listed`,
);

// 7. The GraphQL endpoint, where it is switched on, sits behind the same grants and policies.
async function graphqlRows(collection: string, selection: string, filter = ""): Promise<string> {
  try {
    const response = await fetch(`${url}/graphql/v1`, {
      method: "POST",
      headers: { apikey: key!, "content-type": "application/json" },
      body: JSON.stringify({
        query: `{ ${collection}${filter} { edges { node { ${selection} } } } }`,
      }),
    });
    const body = (await response.json().catch(() => null)) as {
      data?: Record<string, { edges?: unknown[] } | null> | null;
    } | null;
    const rows = body?.data?.[collection]?.edges?.length ?? 0;
    return rows > 0 ? `${rows} ROW(S) RETURNED` : `no rows (HTTP ${response.status})`;
  } catch {
    return "no rows (endpoint unreachable)";
  }
}

const graphqlInbox = await graphqlRows("contact_messagesCollection", "id");
check("anon reads no message through GraphQL", graphqlInbox.startsWith("no rows"), graphqlInbox);
const graphqlDrafts = await graphqlRows(
  "projectsCollection",
  "slug",
  "(filter: { status: { neq: published } })",
);
check(
  "anon reads no unpublished project through GraphQL",
  graphqlDrafts.startsWith("no rows"),
  graphqlDrafts,
);

let failed = 0;
for (const r of results) {
  if (!r.ok) failed += 1;
  console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}  (${r.detail})`);
}
console.log(failed ? `\n${failed} check(s) failed.` : "\nAll checks passed.");
process.exit(failed ? 1 : 0);
