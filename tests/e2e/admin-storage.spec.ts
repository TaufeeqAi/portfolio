import { expect, test } from "@playwright/test";
import { signedInClient } from "./support/admin";
import {
  E2E_DRAFT_SLUG,
  E2E_STORAGE_ADMIN,
  E2E_VISITOR,
  resolveLocalSupabase,
} from "./support/local-supabase";

/**
 * The Storage service enforces bucket MIME types and size limits and serves public URLs,
 * none of which the SQL-level pgTAP tests can reach. These run against the local stack.
 */
const local = resolveLocalSupabase();
test.skip(!local, "Needs the local Supabase stack: run `pnpm db:start` first.");
// One admin for this file; its sign-ins mustn't overlap (see support/local-supabase.ts).
test.describe.configure({ mode: "serial" });

const BUCKET = "project-media";
const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);
const uniquePath = (label: string) => `e2e/${Date.now()}-${label}.png`;

const signedInAdmin = () => signedInClient(E2E_STORAGE_ADMIN, { secondFactor: true });

test("admin uploads are served by public URL; type and size limits hold", async ({ request }) => {
  const admin = await signedInAdmin();
  const bucket = admin.storage.from(BUCKET);
  const path = uniquePath("probe");

  const upload = await bucket.upload(path, PNG_1X1, { contentType: "image/png" });
  expect(upload.error).toBeNull();
  try {
    const anonymous = await request.get(bucket.getPublicUrl(path).data.publicUrl);
    expect(anonymous.status()).toBe(200);
    expect(anonymous.headers()["content-type"]).toContain("image/png");

    // Allowed name, disallowed type: the bucket's MIME allowlist must reject it.
    const svg = await bucket.upload(
      uniquePath("svg"),
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
      { contentType: "image/svg+xml" },
    );
    expect(svg.error?.message).toMatch(/mime type .* is not supported/i);

    // One byte over the 8 MB bucket limit.
    const oversized = await bucket.upload(uniquePath("big"), Buffer.alloc(8 * 1024 * 1024 + 1), {
      contentType: "image/png",
    });
    expect(oversized.error?.message).toMatch(/exceeded the maximum allowed size/i);
  } finally {
    await bucket.remove([path]);
  }
});

test("a signed-in non-admin cannot upload", async () => {
  const visitor = await signedInClient(E2E_VISITOR);
  const { error } = await visitor.storage
    .from(BUCKET)
    .upload(uniquePath("visitor"), PNG_1X1, { contentType: "image/png" });
  expect(error).not.toBeNull();
});

test("a file a page uses can't be deleted until the page lets go of it", async ({ request }) => {
  const admin = await signedInAdmin();
  const bucket = admin.storage.from(BUCKET);
  const path = uniquePath("cover");
  const publicUrl = bucket.getPublicUrl(path).data.publicUrl;
  expect((await bucket.upload(path, PNG_1X1, { contentType: "image/png" })).error).toBeNull();

  const setCover = (cover: string | null) =>
    admin
      .from("projects")
      .update({ cover_path: cover, cover_alt: cover ? "E2E cover" : null })
      .eq("slug", E2E_DRAFT_SLUG)
      .select("id");
  try {
    expect((await setCover(path)).data).toHaveLength(1);
    const refused = await bucket.remove([path]);
    expect(refused.data ?? []).toEqual([]);
    expect((await request.get(publicUrl)).status()).toBe(200);

    expect((await setCover(null)).data).toHaveLength(1);
    const removed = await bucket.remove([path]);
    expect(removed.data?.map((object) => object.name)).toEqual([path]);
    expect((await request.get(publicUrl)).status()).not.toBe(200);
  } finally {
    await setCover(null);
    await bucket.remove([path]);
  }
});
