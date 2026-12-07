"use server";

import { randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { failed, succeeded, type ActionResult } from "@/lib/admin/result";
import { removeStored } from "@/lib/admin/storage";
import {
  isUploadKind,
  objectName,
  OBJECT_NAME_PATTERN,
  UPLOAD_KINDS,
  uploadProblem,
} from "@/lib/admin/uploads";
import { requireAdmin } from "@/lib/auth/admin";
import type { StorageBucket } from "@/lib/storage";

export type PreparedUpload =
  { ok: true; bucket: StorageBucket; path: string; token: string } | { ok: false; message: string };

/**
 * Step one of every upload. The server checks the file's declared type and size,
 * chooses the object's name, and returns a one-time signed upload token; the
 * browser then sends the bytes straight to Storage (no request-size limit of
 * the app server in the way). Storage checks the type and size again, and the
 * name against the bucket policy.
 */
export async function prepareUpload(
  kind: string,
  fileName: string,
  contentType: string,
  size: number,
): Promise<PreparedUpload> {
  const { supabase } = await requireAdmin();
  if (!isUploadKind(kind)) return { ok: false, message: "Unknown upload type." };
  const problem = uploadProblem(kind, contentType, size);
  if (problem) return { ok: false, message: problem };

  const bucket = UPLOAD_KINDS[kind].bucket;
  const random = randomUUID().replace(/-/g, "").slice(0, 12);
  const path = objectName(kind, String(fileName).slice(0, 200), contentType, random);
  const { data, error } = await supabase.storage.from(bucket).createSignedUploadUrl(path);
  if (error || !data) return { ok: false, message: "The upload couldn't start. Try again." };
  return { ok: true, bucket, path: data.path, token: data.token };
}

/**
 * Deletes a file from the media library. The storage policy keeps anything that
 * content still uses, so a file in use is reported, not removed.
 */
export async function deleteStoredFile(bucket: string, path: string): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  if (bucket !== "project-media" && bucket !== "site-assets") return failed("Unknown bucket.");
  if (!OBJECT_NAME_PATTERN.test(path)) return failed("That isn't a file the site manages.");

  const removed = await removeStored(supabase, bucket, [path]);
  if (removed.length === 0) {
    return failed("That file is still used by a page, so it was kept. Remove it there first.");
  }
  // Nothing public used it, so no public page changes; just redraw the library.
  refresh();
  return succeeded("File deleted.");
}
