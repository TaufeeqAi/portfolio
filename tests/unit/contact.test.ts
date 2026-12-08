// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { inboxHref, parseInboxQuery, replyHref, searchFilter, searchTerm } from "@/lib/admin/inbox";
import {
  handleContactPost,
  MAX_BODY_BYTES,
  NOT_SENT_PAGE,
  SENT_PAGE,
  type ContactDependencies,
} from "@/lib/contact/handler";
import {
  clientAddress,
  isSameOrigin,
  normaliseAddress,
  readBody,
  requestFormat,
  senderKey,
} from "@/lib/contact/request";
import {
  CONTACT_REASONS,
  contactFieldErrors,
  contactMessageSchema,
  type ContactMessage,
} from "@/lib/contact/schema";
import type { StoreOutcome } from "@/lib/contact/store";

const VALID = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  reason: "job",
  message: "Hello — are you open to a role?",
};

function errorsFor(input: unknown) {
  const parsed = contactMessageSchema.safeParse(input);
  return parsed.success ? {} : contactFieldErrors(parsed.error);
}

describe("contact message schema", () => {
  it("accepts a valid message and normalises it", () => {
    const parsed = contactMessageSchema.parse({
      name: "  Ada Lovelace ",
      email: " ada@example.com ",
      reason: "",
      message: "  First line\r\nSecond\rThird  ",
    });
    expect(parsed).toEqual({
      name: "Ada Lovelace",
      email: "ada@example.com",
      reason: null,
      message: "First line\nSecond\nThird",
    });
  });

  it("names each missing field in plain words", () => {
    expect(errorsFor({})).toEqual({
      name: "Enter your name.",
      email: "Enter your email address.",
      message: "Write a message.",
    });
    expect(errorsFor({ name: "   ", email: "", message: "\n\n" })).toEqual({
      name: "Enter your name.",
      email: "Enter your email address.",
      message: "Write a message.",
    });
  });

  it("holds the table's length limits exactly", () => {
    expect(errorsFor({ ...VALID, name: "a".repeat(120), message: "m".repeat(5000) })).toEqual({});
    expect(Object.keys(errorsFor({ ...VALID, name: "a".repeat(121) }))).toEqual(["name"]);
    expect(Object.keys(errorsFor({ ...VALID, message: "m".repeat(5001) }))).toEqual(["message"]);
    expect(Object.keys(errorsFor({ ...VALID, email: `${"a".repeat(245)}@example.com` }))).toEqual([
      "email",
    ]);
    // A CRLF counts as one character, as it does in the textarea.
    expect(errorsFor({ ...VALID, message: "m\r\n".repeat(2500) })).toEqual({});
  });

  it("refuses control characters, but keeps a message's tabs and line breaks", () => {
    expect(Object.keys(errorsFor({ ...VALID, name: "Ada\u0000" }))).toEqual(["name"]);
    expect(Object.keys(errorsFor({ ...VALID, name: "Ada\nLovelace" }))).toEqual(["name"]);
    expect(Object.keys(errorsFor({ ...VALID, message: "Hi\u0000there" }))).toEqual(["message"]);
    expect(errorsFor({ ...VALID, message: "Col\tumn\nrow" })).toEqual({});
  });

  it("accepts every listed reason, or none, and nothing else", () => {
    for (const reason of CONTACT_REASONS) {
      expect(errorsFor({ ...VALID, reason: reason.value })).toEqual({});
    }
    expect(errorsFor({ ...VALID, reason: undefined })).toEqual({});
    expect(errorsFor({ ...VALID, reason: "spam" })).toEqual({
      reason: "Choose one of the listed reasons.",
    });
  });

  it("checks the email address's shape", () => {
    for (const email of ["ada", "ada@", "@example.com", "ada@example", "ada @example.com"]) {
      expect(errorsFor({ ...VALID, email }).email).toBe(
        "Enter an email address like name@example.com.",
      );
    }
  });

  it("turns values of the wrong type into field errors, not exceptions", () => {
    expect(Object.keys(errorsFor({ name: 1, email: [], message: {} })).sort()).toEqual([
      "email",
      "message",
      "name",
    ]);
  });
});

describe("contact request checks", () => {
  const headers = (init: Record<string, string>) => new Headers(init);

  it("accepts JSON and plain form posts in UTF-8 only", () => {
    expect(requestFormat(headers({ "content-type": "application/json" }))).toBe("json");
    expect(requestFormat(headers({ "content-type": "application/json; charset=UTF-8" }))).toBe(
      "json",
    );
    expect(requestFormat(headers({ "content-type": "application/x-www-form-urlencoded" }))).toBe(
      "form",
    );
    for (const type of [
      "text/plain",
      "multipart/form-data; boundary=x",
      "application/json; charset=latin1",
      "",
    ]) {
      expect(requestFormat(headers({ "content-type": type }))).toBeNull();
    }
  });

  it("accepts only requests whose Origin is the host they were sent to", () => {
    expect(isSameOrigin(headers({ origin: "https://example.dev", host: "example.dev" }))).toBe(
      true,
    );
    expect(
      isSameOrigin(
        headers({
          origin: "https://example.dev",
          host: "internal:3000",
          "x-forwarded-host": "example.dev",
        }),
      ),
    ).toBe(true);
    expect(isSameOrigin(headers({ origin: "https://evil.test", host: "example.dev" }))).toBe(false);
    expect(isSameOrigin(headers({ host: "example.dev" }))).toBe(false);
    expect(isSameOrigin(headers({ origin: "null", host: "example.dev" }))).toBe(false);
    expect(isSameOrigin(headers({ origin: "not a url", host: "example.dev" }))).toBe(false);
  });

  it("reads a body only up to the limit, declared or not", async () => {
    const small = new Request("https://example.dev", { method: "POST", body: "héllo" });
    expect(await readBody(small, 64)).toEqual({ ok: true, text: "héllo" });

    const declared = new Request("https://example.dev", {
      method: "POST",
      body: "x",
      headers: { "content-length": "100000" },
    });
    expect(await readBody(declared, 64)).toEqual({ ok: false, error: "too_large" });

    const chunks = new ReadableStream<Uint8Array>({
      start(controller) {
        for (let i = 0; i < 4; i += 1) controller.enqueue(new Uint8Array(40));
        controller.close();
      },
    });
    const streamed = new Request("https://example.dev", {
      method: "POST",
      body: chunks,
      duplex: "half",
    } as RequestInit);
    expect(await readBody(streamed, 64)).toEqual({ ok: false, error: "too_large" });

    const invalid = new Request("https://example.dev", {
      method: "POST",
      body: new Uint8Array([0xff, 0xfe]),
    });
    expect(await readBody(invalid, 64)).toEqual({ ok: false, error: "malformed" });
  });

  it("reads the visitor's address the way the platform reports it", () => {
    expect(
      clientAddress(headers({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "198.51.100.1" })),
    ).toBe("203.0.113.7");
    expect(clientAddress(headers({ "x-forwarded-for": "198.51.100.1, 10.0.0.1" }))).toBe(
      "198.51.100.1",
    );
    expect(clientAddress(headers({}))).toBeNull();
    expect(normaliseAddress("203.0.113.7:443")).toBe("203.0.113.7");
    expect(normaliseAddress("::ffff:203.0.113.7")).toBe("203.0.113.7");
    expect(normaliseAddress("not-an-address")).toBeNull();
  });

  it("counts an IPv6 visitor by their /64", () => {
    expect(normaliseAddress("2001:db8:1:2:aaaa::1")).toBe("2001:db8:1:2::/64");
    expect(normaliseAddress("[2001:db8:1:2:bbbb::2]:443")).toBe("2001:db8:1:2::/64");
    expect(normaliseAddress("2001:db8::1")).toBe("2001:db8:0:0::/64");
    expect(normaliseAddress("fe80::1%eth0")).toBe("fe80:0:0:0::/64");
    expect(normaliseAddress("2001:db8:1:3::1")).not.toBe(normaliseAddress("2001:db8:1:2::1"));
  });

  it("keys senders by a keyed hash the database accepts, never the address", () => {
    const key = senderKey("203.0.113.7", "secret-one-long-enough");
    expect(key).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(key).not.toContain("203");
    expect(senderKey("203.0.113.7", "secret-one-long-enough")).toBe(key);
    expect(senderKey("203.0.113.8", "secret-one-long-enough")).not.toBe(key);
    expect(senderKey("203.0.113.7", "secret-two-long-enough")).not.toBe(key);
    expect(senderKey(null, "secret-one-long-enough")).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });
});

describe("contact route", () => {
  const SECRET = "sb_secret_test_value_long_enough";

  function setup(outcome: StoreOutcome = { outcome: "sent" }, configured = true) {
    const stored: { message: ContactMessage; sender: string }[] = [];
    const logs: string[] = [];
    const deps: ContactDependencies = {
      config: () => (configured ? { url: "http://db.test", secretKey: SECRET } : null),
      store: async (_config, message, sender) => {
        stored.push({ message, sender });
        return outcome;
      },
      log: (event, detail) => logs.push(`${event} ${JSON.stringify(detail ?? {})}`),
    };
    return { deps, stored, logs };
  }

  function post(
    body: BodyInit,
    {
      type = "application/json",
      origin = "https://example.dev",
      extra = {},
    }: { type?: string; origin?: string | null; extra?: Record<string, string> } = {},
  ) {
    const headers: Record<string, string> = {
      "content-type": type,
      host: "example.dev",
      "x-forwarded-for": "203.0.113.7",
      ...extra,
    };
    if (origin) headers.origin = origin;
    return new Request("https://example.dev/api/contact", { method: "POST", body, headers });
  }

  const json = (value: unknown) => JSON.stringify(value);

  it("stores a valid message and answers 201", async () => {
    const { deps, stored } = setup();
    const response = await handleContactPost(post(json({ ...VALID, website: "" })), deps);
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ ok: true });
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(stored).toHaveLength(1);
    expect(stored[0]!.message).toEqual({ ...VALID, message: VALID.message });
    expect(stored[0]!.sender).toBe(senderKey("203.0.113.7", SECRET));
  });

  it.each([
    ["text/plain", 415, "unsupported"],
    ["multipart/form-data; boundary=x", 415, "unsupported"],
  ])("refuses %s bodies", async (type, status, error) => {
    const { deps, stored } = setup();
    const response = await handleContactPost(post(json(VALID), { type }), deps);
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ ok: false, error });
    expect(stored).toHaveLength(0);
  });

  it("refuses posts from another site, or with no Origin", async () => {
    for (const origin of ["https://evil.test", null]) {
      const { deps, stored } = setup();
      const response = await handleContactPost(post(json(VALID), { origin }), deps);
      expect(response.status).toBe(403);
      expect(await response.json()).toEqual({ ok: false, error: "forbidden" });
      expect(stored).toHaveLength(0);
    }
  });

  it("refuses oversized and malformed bodies", async () => {
    const { deps, stored } = setup();
    const big = await handleContactPost(post("x".repeat(MAX_BODY_BYTES + 1)), deps);
    expect(big.status).toBe(413);
    for (const body of ["{not json", "[1, 2]", "null", '"text"']) {
      const response = await handleContactPost(post(body), deps);
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ ok: false, error: "malformed" });
    }
    expect(stored).toHaveLength(0);
  });

  it("refuses a filled-in spam trap before anything else is checked", async () => {
    const { deps, stored, logs } = setup();
    const response = await handleContactPost(
      post(json({ name: "", website: "https://spam.test" })),
      deps,
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ ok: false, error: "rejected" });
    expect(stored).toHaveLength(0);
    expect(logs).toHaveLength(1);
  });

  it("returns field errors for an invalid message and stores nothing", async () => {
    const { deps, stored } = setup();
    const response = await handleContactPost(post(json({ ...VALID, email: "nope" })), deps);
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({
      ok: false,
      error: "invalid",
      fieldErrors: { email: "Enter an email address like name@example.com." },
    });
    expect(stored).toHaveLength(0);
  });

  it("answers 503 without the secret key, and never claims delivery", async () => {
    const { deps, stored, logs } = setup({ outcome: "sent" }, false);
    const response = await handleContactPost(post(json(VALID)), deps);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ ok: false, error: "unavailable" });
    expect(stored).toHaveLength(0);
    expect(logs.join()).toContain("SUPABASE_SECRET_KEY");
  });

  it("passes the database's rate limits on with Retry-After", async () => {
    const sender = await handleContactPost(
      post(json(VALID)),
      setup({ outcome: "sender_limit", retryAfter: 1200 }).deps,
    );
    expect(sender.status).toBe(429);
    expect(sender.headers.get("retry-after")).toBe("1200");
    expect(await sender.json()).toEqual({
      ok: false,
      error: "rate_limited",
      scope: "sender",
      retryAfter: 1200,
    });

    const site = await handleContactPost(
      post(json(VALID)),
      setup({ outcome: "site_limit", retryAfter: 60 }).deps,
    );
    expect(site.status).toBe(429);
    expect((await site.json()).scope).toBe("site");
  });

  it("answers 503 when the inbox can't store it, logging no personal data", async () => {
    const { deps, logs } = setup({ outcome: "failed", code: "PGRST202" });
    const response = await handleContactPost(post(json(VALID)), deps);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ ok: false, error: "unavailable" });
    const logged = logs.join("\n");
    expect(logged).toContain("PGRST202");
    for (const value of [VALID.name, VALID.email, VALID.message, "203.0.113.7"]) {
      expect(logged).not.toContain(value);
    }
  });

  it("redirects a plain form post to a page that says what happened", async () => {
    const form = "application/x-www-form-urlencoded";
    const ok = await handleContactPost(
      post(new URLSearchParams(VALID).toString(), { type: form }),
      setup().deps,
    );
    expect(ok.status).toBe(303);
    expect(ok.headers.get("location")).toBe(SENT_PAGE);

    const invalid = await handleContactPost(
      post(new URLSearchParams({ ...VALID, email: "nope" }).toString(), { type: form }),
      setup().deps,
    );
    expect(invalid.status).toBe(303);
    expect(invalid.headers.get("location")).toBe(NOT_SENT_PAGE);

    const limited = await handleContactPost(
      post(new URLSearchParams(VALID).toString(), { type: form }),
      setup({ outcome: "sender_limit", retryAfter: 60 }).deps,
    );
    expect(limited.headers.get("location")).toBe(NOT_SENT_PAGE);
  });
});

describe("inbox helpers", () => {
  it("reads the view, search and page, with safe defaults", () => {
    expect(parseInboxQuery({})).toEqual({ view: "inbox", q: "", page: 1 });
    expect(parseInboxQuery({ view: "archived", q: " Ada ", page: "3" })).toEqual({
      view: "archived",
      q: "Ada",
      page: 3,
    });
    expect(parseInboxQuery({ view: "drafts", page: "-2" })).toEqual({
      view: "inbox",
      q: "",
      page: 1,
    });
    expect(parseInboxQuery({ view: ["unread", "read"], page: "abc" }).view).toBe("unread");
  });

  it("links keep the view, search and page, and leave out defaults", () => {
    expect(inboxHref({ view: "inbox", q: "", page: 1 })).toBe("/admin/messages");
    expect(inboxHref({ view: "unread", q: "ada lovelace", page: 2 })).toBe(
      "/admin/messages?view=unread&q=ada+lovelace&page=2",
    );
    expect(inboxHref({ view: "read" }, "abc")).toBe("/admin/messages/abc?view=read");
  });

  it("makes search text safe for a PostgREST filter", () => {
    expect(searchTerm('  "Ada"  \\ Love*lace 100%  ')).toBe("Ada Love lace 100");
    expect(searchTerm("a\u0000b")).toBe("a b");
    expect(searchTerm("   ")).toBeNull();
    expect(searchTerm("x".repeat(500))).toHaveLength(100);
    expect(searchFilter("Smith, (Jr)")).toBe(
      'name.ilike."*Smith, (Jr)*",email.ilike."*Smith, (Jr)*",message.ilike."*Smith, (Jr)*"',
    );
  });

  it("builds a reply link that can only address the sender", () => {
    expect(replyHref("ada@example.com")).toBe(
      "mailto:ada@example.com?subject=Re%3A%20your%20message",
    );
    expect(replyHref("a?cc=evil@x.test&bcc=b@x.test")).toBe(
      "mailto:a%3Fcc%3Devil@x.test%26bcc%3Db@x.test?subject=Re%3A%20your%20message",
    );
  });
});
