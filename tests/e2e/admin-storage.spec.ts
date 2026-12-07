import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { E2E_ADMIN, E2E_VISITOR, resolveLocalSupabase } from "./support/local-supabase";

/**
 * The Storage service enforces bucket MIME types and size limits and serves public URLs,
 * none of which the SQL-level pgTAP tests can reach. These run against the local stack.
 */
const local = resolveLocalSupabase();
test.skip(!local, "Needs the local Supabase stack: run `pnpm db:start` first.");

const BUCKET = "project-media";
const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);
const uniquePath = (label: string) => `e2e/${Date.now()}-${label}.png`;

async function signedInClient(email: string, password: string) {
  const client = createClient(local!.url, local!.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`sign-in failed for ${email}: ${error.message}`);
  return client;
}

test("admin uploads are served by public URL; type and size limits hold", async ({ request }) => {
  const admin = await signedInClient(E2E_ADMIN.email, E2E_ADMIN.password);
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
  const visitor = await signedInClient(E2E_VISITOR.email, E2E_VISITOR.password);
  const { error } = await visitor.storage
    .from(BUCKET)
    .upload(uniquePath("visitor"), PNG_1X1, { contentType: "image/png" });
  expect(error).not.toBeNull();
});
