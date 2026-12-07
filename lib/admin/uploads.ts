import type { StorageBucket } from "@/lib/storage";

/**
 * What each kind of upload may be. The Storage buckets enforce the same types and
 * (looser) sizes themselves (docs/security-model.md §8); these rules give a clear
 * message before any bytes are sent.
 */
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/avif"] as const;
const MB = 1024 * 1024;

export const UPLOAD_KINDS = {
  cover: { bucket: "project-media", types: IMAGE_TYPES, maxBytes: 8 * MB, label: "cover image" },
  media: { bucket: "project-media", types: IMAGE_TYPES, maxBytes: 8 * MB, label: "image" },
  avatar: { bucket: "site-assets", types: IMAGE_TYPES, maxBytes: 5 * MB, label: "photo" },
  resume: {
    bucket: "site-assets",
    types: ["application/pdf"] as const,
    maxBytes: 10 * MB,
    label: "résumé PDF",
  },
} as const satisfies Record<
  string,
  { bucket: StorageBucket; types: readonly string[]; maxBytes: number; label: string }
>;

export type UploadKind = keyof typeof UPLOAD_KINDS;

export function isUploadKind(value: unknown): value is UploadKind {
  return typeof value === "string" && Object.hasOwn(UPLOAD_KINDS, value);
}

const EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/avif": "avif",
  "application/pdf": "pdf",
};

/** The storage policy's rule for object names (supabase/migrations/…_storage.sql). */
export const OBJECT_NAME_PATTERN = /^[a-z0-9][a-z0-9/_-]*\.(png|jpg|jpeg|webp|avif|pdf)$/;

/** Why a file can't be uploaded as `kind`, or null when it can. */
export function uploadProblem(kind: UploadKind, type: string, size: number): string | null {
  const rule = UPLOAD_KINDS[kind];
  if (!(rule.types as readonly string[]).includes(type)) {
    return kind === "resume"
      ? "Upload the résumé as a PDF."
      : "Use a PNG, JPEG, WebP or AVIF image. (SVG isn't accepted: it can carry script.)";
  }
  if (!Number.isFinite(size) || size <= 0) return "That file is empty.";
  if (size > rule.maxBytes) {
    return `That file is ${(size / MB).toFixed(1)} MB; the limit for a ${rule.label} is ${rule.maxBytes / MB} MB.`;
  }
  return null;
}

/**
 * The stored name: kind, a readable part of the original name, and a random
 * suffix. The original name is only a hint; it's reduced to [a-z0-9-] and the
 * extension always comes from the checked file type.
 *   objectName("media", "EMMA Architecture (v2).PNG", "image/png", "3f9a2c1b7d")
 *     === "media-emma-architecture-v2-3f9a2c1b7d.png"
 */
export function objectName(kind: UploadKind, originalName: string, type: string, random: string) {
  const readable = originalName
    .replace(/\.[^.]*$/, "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  const suffix = random.toLowerCase().replace(/[^a-z0-9]/g, "");
  return `${kind}-${readable ? `${readable}-` : ""}${suffix}.${EXTENSIONS[type] ?? "bin"}`;
}

/**
 * True when `path` is a name the CMS could have generated for `kind`'s bucket:
 * a flat, safe name with an extension the kind allows. Used before attaching an
 * uploaded object to content.
 */
export function isAttachablePath(kind: UploadKind, path: string): boolean {
  if (path.length > 200 || path.includes("/") || !OBJECT_NAME_PATTERN.test(path)) return false;
  const extension = path.slice(path.lastIndexOf(".") + 1);
  return UPLOAD_KINDS[kind].types.some(
    (type) => EXTENSIONS[type] === extension || (extension === "jpeg" && type === "image/jpeg"),
  );
}
