import "server-only";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";

/** The request formats the contact route accepts: the form's fetch, or a plain form post without JavaScript. */
export type RequestFormat = "json" | "form";

export function requestFormat(headers: Headers): RequestFormat | null {
  const [type = "", ...params] = (headers.get("content-type") ?? "")
    .split(";")
    .map((part) => part.trim().toLowerCase());
  const charset = params.find((param) => param.startsWith("charset="))?.slice(8);
  if (charset && !["utf-8", "utf8", '"utf-8"'].includes(charset)) return null;
  if (type === "application/json") return "json";
  if (type === "application/x-www-form-urlencoded") return "form";
  return null;
}

/**
 * True when the browser says the request came from a page on this site: the
 * Origin header names the host the request was sent to. Browsers always send
 * Origin with a POST, so another site's page can't post to the inbox on a
 * visitor's behalf. (A script outside a browser can send any header; the rate
 * limits are what stop those.)
 */
export function isSameOrigin(headers: Headers): boolean {
  const origin = headers.get("origin");
  if (!origin || origin === "null") return false;
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false;
  }
  const host = headers.get("x-forwarded-host")?.split(",")[0]?.trim() || headers.get("host");
  return Boolean(host) && originHost.toLowerCase() === host!.toLowerCase();
}

export type BodyResult =
  { ok: true; text: string } | { ok: false; error: "too_large" | "malformed" };

/**
 * Reads the body as UTF-8, giving up as soon as it passes `maxBytes`: the
 * declared length is checked first, but a chunked body has none, so the
 * stream is counted as it arrives.
 */
export async function readBody(request: Request, maxBytes: number): Promise<BodyResult> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(declared) && declared > maxBytes) return { ok: false, error: "too_large" };
  if (!request.body) return { ok: true, text: "" };

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, error: "too_large" };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, error: "malformed" };
  }

  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return { ok: true, text: new TextDecoder("utf-8", { fatal: true }).decode(bytes) };
  } catch {
    return { ok: false, error: "malformed" };
  }
}

/**
 * The visitor's address as the hosting platform reports it. Vercel sets
 * x-real-ip and x-forwarded-for itself and overwrites what a client sends;
 * on a server without such a proxy in front, both could be forged.
 * IPv6 is cut to its /64, the block one household or device usually holds.
 */
export function clientAddress(headers: Headers): string | null {
  const candidates = [headers.get("x-real-ip"), headers.get("x-forwarded-for")?.split(",")[0]];
  for (const candidate of candidates) {
    const address = normaliseAddress(candidate);
    if (address) return address;
  }
  return null;
}

export function normaliseAddress(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let value = raw.trim();
  const bracketed = /^\[([^\]]+)\](?::\d+)?$/.exec(value);
  if (bracketed) value = bracketed[1]!;
  else if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(value))
    value = value.slice(0, value.lastIndexOf(":"));
  value = value.replace(/%.*$/, "");

  const version = isIP(value);
  if (version === 4) return value;
  if (version !== 6) return null;
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(value);
  if (mapped && isIP(mapped[1]!) === 4) return mapped[1]!;
  const prefix = expandIpv6(value)
    .slice(0, 4)
    .map((group) => parseInt(group, 16).toString(16))
    .join(":");
  return `${prefix}::/64`;
}

/** The eight groups of a valid IPv6 address (isIP has already checked it). */
function expandIpv6(address: string): string[] {
  let text = address.toLowerCase();
  const embedded = /(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(text);
  if (embedded) {
    const [a, b, c, d] = embedded.slice(1).map(Number) as [number, number, number, number];
    text = `${text.slice(0, embedded.index)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const [head = "", tail] = text.split("::");
  const headGroups = head ? head.split(":") : [];
  if (tail === undefined) return headGroups;
  const tailGroups = tail ? tail.split(":") : [];
  const zeros = Array.from({ length: 8 - headGroups.length - tailGroups.length }, () => "0");
  return [...headGroups, ...zeros, ...tailGroups];
}

/**
 * What the rate limits count instead of the address: an HMAC-SHA256 keyed
 * with a server secret, so the database never holds an address and a stored
 * value can't be matched to one without that secret. 43 base64url characters.
 */
export function senderKey(address: string | null, secret: string): string {
  return createHmac("sha256", secret)
    .update(`contact-rate:${address ?? "unknown"}`)
    .digest("base64url");
}
