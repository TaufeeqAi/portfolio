export type ImageSize = { width: number; height: number; type: "image/png" | "image/webp" };

/**
 * An image's pixel size, read from its header: PNG, or WebP in any of its three
 * forms (lossy VP8, lossless VP8L, extended VP8X). Null for anything else, so a
 * caller never stores a guessed size.
 */
export function imageSize(bytes: Uint8Array): ImageSize | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ascii = (start: number, length: number) =>
    String.fromCharCode(...bytes.subarray(start, start + length));

  // PNG: an 8-byte signature, then the IHDR chunk with big-endian width and height.
  if (
    bytes.length >= 24 &&
    view.getUint32(0) === 0x89504e47 &&
    view.getUint32(4) === 0x0d0a1a0a &&
    ascii(12, 4) === "IHDR"
  ) {
    return { width: view.getUint32(16), height: view.getUint32(20), type: "image/png" };
  }

  // WebP: "RIFF", a size, "WEBP", then the first chunk.
  if (bytes.length >= 30 && ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") {
    const chunk = ascii(12, 4);
    if (chunk === "VP8 " && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
      return {
        width: view.getUint16(26, true) & 0x3fff,
        height: view.getUint16(28, true) & 0x3fff,
        type: "image/webp",
      };
    }
    if (chunk === "VP8L" && bytes[20] === 0x2f) {
      const bits = view.getUint32(21, true);
      return {
        width: (bits & 0x3fff) + 1,
        height: ((bits >>> 14) & 0x3fff) + 1,
        type: "image/webp",
      };
    }
    if (chunk === "VP8X") {
      return {
        width: 1 + (bytes[24]! | (bytes[25]! << 8) | (bytes[26]! << 16)),
        height: 1 + (bytes[27]! | (bytes[28]! << 8) | (bytes[29]! << 16)),
        type: "image/webp",
      };
    }
  }
  return null;
}
