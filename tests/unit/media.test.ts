// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MEDIA } from "@/content/media/manifest.mts";
import { isAttachablePath, OBJECT_NAME_PATTERN } from "@/lib/admin/uploads";
import { imageSize } from "@/scripts/lib/image-size.mts";
import { checkManifest, mediaObjectName, type MediaEntry } from "@/scripts/lib/media.mts";

const MEDIA_DIR = path.join(process.cwd(), "content", "media");
const read = (file: string) => {
  try {
    return new Uint8Array(readFileSync(path.join(MEDIA_DIR, file)));
  } catch {
    return null;
  }
};

/** A minimal header for each image format, padded to 32 bytes. */
function header(parts: (string | number[])[]): Uint8Array {
  const bytes: number[] = [];
  for (const part of parts) {
    if (typeof part === "string") bytes.push(...[...part].map((char) => char.charCodeAt(0)));
    else bytes.push(...part);
  }
  while (bytes.length < 32) bytes.push(0);
  return new Uint8Array(bytes);
}

describe("image size", () => {
  it("reads every image in the media library", () => {
    for (const entry of MEDIA) {
      const size = imageSize(read(entry.file)!);
      expect(size, entry.file).toEqual({ width: 1280, height: 604, type: "image/webp" });
    }
  });

  it("reads PNG and the three WebP forms, and refuses anything else", () => {
    const png = header([
      [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
      [0, 0, 0, 13],
      "IHDR",
      [0, 0, 0x05, 0x00], // 1280
      [0, 0, 0x02, 0x5c], // 604
    ]);
    expect(imageSize(png)).toEqual({ width: 1280, height: 604, type: "image/png" });

    // Lossless: 14 bits of width - 1, then 14 bits of height - 1.
    const bits = (1280 - 1) | ((604 - 1) << 14);
    const vp8l = header([
      "RIFF",
      [0, 0, 0, 0],
      "WEBPVP8L",
      [0, 0, 0, 0],
      [0x2f, bits & 0xff, (bits >> 8) & 0xff, (bits >> 16) & 0xff, (bits >>> 24) & 0xff],
    ]);
    expect(imageSize(vp8l)).toEqual({ width: 1280, height: 604, type: "image/webp" });

    // Extended: 24-bit canvas width - 1 and height - 1.
    const vp8x = header([
      "RIFF",
      [0, 0, 0, 0],
      "WEBPVP8X",
      [10, 0, 0, 0],
      [0, 0, 0, 0],
      [0xff, 0x04, 0x00], // 1279
      [0x5b, 0x02, 0x00], // 603
    ]);
    expect(imageSize(vp8x)).toEqual({ width: 1280, height: 604, type: "image/webp" });

    expect(imageSize(header(["GIF89a"]))).toBeNull();
    expect(imageSize(new Uint8Array(4))).toBeNull();
  });
});

describe("media library", () => {
  it("has no problems: files exist, alt text and provenance are present", () => {
    expect(checkManifest(MEDIA, read)).toEqual([]);
  });

  it("names objects the way the CMS does, from their content", () => {
    for (const entry of MEDIA) {
      const bytes = read(entry.file)!;
      const name = mediaObjectName(entry, bytes);
      expect(name).toMatch(OBJECT_NAME_PATTERN);
      expect(isAttachablePath("media", name)).toBe(true);
      expect(mediaObjectName(entry, bytes)).toBe(name);
    }
    const entry = { file: "pdf-rag-api-docs.webp" };
    expect(mediaObjectName(entry, new Uint8Array([1]))).not.toBe(
      mediaObjectName(entry, new Uint8Array([2])),
    );
  });

  it("only attaches media to projects the seed creates", () => {
    const seed = readFileSync(path.join(process.cwd(), "supabase", "seed.sql"), "utf8");
    for (const entry of MEDIA) expect(seed).toContain(`'${entry.project}', 'published'`);
  });

  it("reports each kind of mistake", () => {
    const good = MEDIA[0]!;
    const bad: MediaEntry[] = [
      { ...good, project: "Not A Slug" },
      { ...good, file: "missing.webp" },
      { ...good, file: "photo.JPG" },
      { ...good, alt: " " },
      { ...good, alt: "x".repeat(301) },
      { ...good, caption: "x".repeat(501) },
      { ...good, source: "" },
      { ...good, kind: "video" as MediaEntry["kind"] },
    ];
    const problems = checkManifest(bad, read);
    for (const expected of [
      "is not a project slug",
      "file not found",
      "lower-case .webp or .png",
      "alt text must be",
      "over 500 characters",
      "say where the image comes from",
      'kind must be "image" or "diagram"',
    ]) {
      expect(
        problems.some((problem) => problem.includes(expected)),
        expected,
      ).toBe(true);
    }
    expect(checkManifest([good, good], read)).toEqual([`${good.file}: listed twice`]);
  });
});
