import "server-only";
import type { StorageBucket } from "@/lib/storage";
import type { SupabaseServerClient } from "@/lib/supabase/server";
import { z } from "zod";
import { formText } from "./schemas";
import { isAttachablePath, type UploadKind, UPLOAD_KINDS } from "./uploads";

/** True when the object exists in the bucket (the admin's session can read its metadata). */
export async function isStored(
  supabase: SupabaseServerClient,
  bucket: StorageBucket,
  path: string,
): Promise<boolean> {
  const { data, error } = await supabase.storage.from(bucket).info(path);
  return !error && Boolean(data);
}

/**
 * Deletes objects, best effort. The storage policy refuses to delete anything a
 * content row still points at, so this can't break a page. Returns the names
 * that were actually removed.
 */
export async function removeStored(
  supabase: SupabaseServerClient,
  bucket: StorageBucket,
  paths: (string | null | undefined)[],
): Promise<string[]> {
  const names = [...new Set(paths.filter((path): path is string => Boolean(path)))];
  if (names.length === 0) return [];
  const { data, error } = await supabase.storage.from(bucket).remove(names);
  if (error || !data) return [];
  return data.map((object) => object.name);
}

const dimension = z.coerce.number().int().min(1).max(10000);

/**
 * The object an upload form attached: its path must be a safe name for the
 * kind's bucket and the object must exist. Width and height are optional (the
 * browser measures images; a failure just leaves them unset).
 */
export async function readUploadedObject(
  supabase: SupabaseServerClient,
  kind: UploadKind,
  form: FormData,
): Promise<{ path: string; width: number | null; height: number | null } | null> {
  const path = formText(form, "path");
  if (!isAttachablePath(kind, path)) return null;
  if (!(await isStored(supabase, UPLOAD_KINDS[kind].bucket, path))) return null;
  const width = dimension.safeParse(formText(form, "width"));
  const height = dimension.safeParse(formText(form, "height"));
  const sized = width.success && height.success;
  return { path, width: sized ? width.data : null, height: sized ? height.data : null };
}
