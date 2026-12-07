"use client";

import { createClient } from "@supabase/supabase-js";
import { useId, type ReactNode } from "react";
import { prepareUpload, type PreparedUpload } from "@/app/admin/(portal)/media/actions";
import { CHECK_THE_FORM, failed, type ActionResult } from "@/lib/admin/result";
import { UPLOAD_KINDS, uploadProblem, type UploadKind } from "@/lib/admin/uploads";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { AdminForm, SubmitButton, useFieldError } from "./admin-form";
import { fieldClass } from "./styles";

/** Sends the bytes straight to Storage with the server's one-time token. */
async function sendToStorage(
  upload: Extract<PreparedUpload, { ok: true }>,
  file: File,
): Promise<string | null> {
  const { url, publishableKey } = getSupabasePublicEnv();
  const storage = createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  }).storage;
  const { error } = await storage
    .from(upload.bucket)
    .uploadToSignedUrl(upload.path, upload.token, file, { contentType: file.type });
  if (!error) return null;
  return /size/i.test(error.message)
    ? "Storage refused the file: it's larger than the bucket allows."
    : /mime|type/i.test(error.message)
      ? "Storage refused the file type."
      : "The upload failed. Check your connection and try again.";
}

/** The image's pixel size, so pages can reserve space for it. Null if the browser can't tell. */
async function imageSize(file: File): Promise<{ width: number; height: number } | null> {
  if (!file.type.startsWith("image/") || typeof createImageBitmap !== "function") return null;
  try {
    const bitmap = await createImageBitmap(file);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size;
  } catch {
    return null;
  }
}

function FileInput({ kind, label, hint }: { kind: UploadKind; label: string; hint?: ReactNode }) {
  const id = useId();
  const error = useFieldError("file");
  const rule = UPLOAD_KINDS[kind];
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <p id={`${id}-hint`} className="text-text-subtle mt-1 text-sm">
        {hint ??
          (kind === "resume"
            ? `PDF, up to ${rule.maxBytes / 1024 / 1024} MB.`
            : `PNG, JPEG, WebP or AVIF, up to ${rule.maxBytes / 1024 / 1024} MB.`)}
      </p>
      <input
        id={id}
        name="file"
        type="file"
        accept={rule.types.join(",")}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-hint ${id}-error` : `${id}-hint`}
        className={`${fieldClass} file:bg-surface-raised file:text-text file:mr-3 file:rounded-md file:border-0 file:px-3 file:py-1.5`}
      />
      {error ? (
        <p id={`${id}-error`} className="text-danger mt-2 text-sm">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Upload, then attach. The file is checked here, the server issues a signed
 * upload token and the object name, the browser sends the bytes to Storage, and
 * only then does `attach` (a Server Action) record the file on the page, with the
 * other fields of this form. The file itself never passes through the app server.
 */
export function UploadForm({
  kind,
  attach,
  fileLabel,
  submitLabel,
  children,
  label,
  hint,
  requiredFields = [],
}: {
  kind: UploadKind;
  attach: (form: FormData) => Promise<ActionResult>;
  fileLabel: string;
  submitLabel: string;
  /** Extra fields sent to `attach` (alt text, caption, type). */
  children?: ReactNode;
  label?: string;
  hint?: ReactNode;
  /** Checked before uploading, so a missing alt text doesn't leave an unused file behind. */
  requiredFields?: { name: string; message: string }[];
}) {
  async function upload(form: FormData): Promise<ActionResult> {
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return failed("Choose a file to upload.", { file: ["Choose a file."] });
    }
    const missing = requiredFields.filter((field) => !String(form.get(field.name) ?? "").trim());
    if (missing.length > 0) {
      return failed(
        CHECK_THE_FORM,
        Object.fromEntries(missing.map((field) => [field.name, [field.message]])),
      );
    }
    const problem = uploadProblem(kind, file.type, file.size);
    if (problem) return failed(problem, { file: [problem] });

    const prepared = await prepareUpload(kind, file.name, file.type, file.size);
    if (!prepared.ok) return failed(prepared.message, { file: [prepared.message] });
    const uploadError = await sendToStorage(prepared, file);
    if (uploadError) return failed(uploadError, { file: [uploadError] });

    const size = await imageSize(file);
    // Only the object's name goes to the server, never the bytes.
    form.delete("file");
    form.set("path", prepared.path);
    if (size) {
      form.set("width", String(size.width));
      form.set("height", String(size.height));
    }
    return attach(form);
  }

  return (
    <AdminForm action={upload} resetOnSuccess label={label} className="grid gap-5">
      <FileInput kind={kind} label={fileLabel} hint={hint} />
      {children}
      <div>
        <SubmitButton pendingLabel="Uploading…">{submitLabel}</SubmitButton>
      </div>
    </AdminForm>
  );
}
