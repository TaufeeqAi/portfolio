import { createHash } from "node:crypto";
import { imageSize } from "./image-size.mts";

export type MediaEntry = {
  /** The project's slug. */
  project: string;
  /** A file in content/media. */
  file: string;
  kind: "image" | "diagram";
  /** What the image shows, for anyone who can't see it. */
  alt: string;
  caption: string;
  /** Where the image comes from, so it can be traced. Not published. */
  source: string;
};

export const MEDIA_LIMITS = { alt: 300, caption: 500, bytes: 8 * 1024 * 1024, side: 10000 };

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const FILE = /^[a-z0-9][a-z0-9-]*\.(webp|png)$/;

/**
 * The storage object's name: readable, and derived from the file's content, so
 * re-running a sync finds what it uploaded before and a changed image gets a new
 * name. It has the shape the CMS gives its own uploads ("media-…-suffix.ext").
 */
export function mediaObjectName(entry: Pick<MediaEntry, "file">, bytes: Uint8Array): string {
  const extension = entry.file.slice(entry.file.lastIndexOf(".") + 1).toLowerCase();
  const readable = entry.file
    .slice(0, entry.file.lastIndexOf("."))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 12);
  return `media-${readable}-${hash}.${extension}`;
}

/** Everything wrong with the manifest; empty when every entry can be synced. */
export function checkManifest(
  entries: readonly MediaEntry[],
  read: (file: string) => Uint8Array | null,
): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const entry of entries) {
    const at = `${entry.file || "(no file)"}:`;
    if (!SLUG.test(entry.project)) problems.push(`${at} "${entry.project}" is not a project slug`);
    if (!FILE.test(entry.file)) problems.push(`${at} use a lower-case .webp or .png name`);
    if (seen.has(entry.file)) problems.push(`${at} listed twice`);
    seen.add(entry.file);
    if (entry.kind !== "image" && entry.kind !== "diagram") {
      problems.push(`${at} kind must be "image" or "diagram"`);
    }
    const alt = entry.alt.trim();
    if (alt.length === 0 || alt.length > MEDIA_LIMITS.alt) {
      problems.push(`${at} alt text must be 1–${MEDIA_LIMITS.alt} characters`);
    }
    if (entry.caption.length > MEDIA_LIMITS.caption) {
      problems.push(`${at} the caption is over ${MEDIA_LIMITS.caption} characters`);
    }
    if (entry.source.trim() === "") problems.push(`${at} say where the image comes from`);

    const bytes = FILE.test(entry.file) ? read(entry.file) : null;
    if (!bytes) {
      if (FILE.test(entry.file)) problems.push(`${at} file not found in content/media`);
      continue;
    }
    if (bytes.length > MEDIA_LIMITS.bytes) problems.push(`${at} larger than 8 MB`);
    const size = imageSize(bytes);
    if (!size) {
      problems.push(`${at} not a readable PNG or WebP image`);
    } else if (!entry.file.endsWith(size.type === "image/png" ? ".png" : ".webp")) {
      problems.push(`${at} the extension doesn't match the image (${size.type})`);
    } else if (size.width > MEDIA_LIMITS.side || size.height > MEDIA_LIMITS.side) {
      problems.push(`${at} wider or taller than ${MEDIA_LIMITS.side} pixels`);
    }
  }
  return problems;
}
