// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, securityHeaders } from "@/lib/security/headers";
import { scanText } from "../../scripts/lib/bundle-scan.mts";

const ROOT = process.cwd();

function sourceFiles(dir: string): string[] {
  return readdirSync(path.join(ROOT, dir)).flatMap((entry) => {
    const relative = `${dir}/${entry}`;
    if (statSync(path.join(ROOT, relative)).isDirectory()) return sourceFiles(relative);
    return /\.tsx?$/.test(entry) ? [relative] : [];
  });
}

const read = (file: string) => readFileSync(path.join(ROOT, file), "utf8");
const APP_SOURCES = ["app", "components", "lib"].flatMap(sourceFiles).concat("proxy.ts");

function directives(policy: string): Map<string, string[]> {
  return new Map(
    policy.split("; ").map((directive) => {
      const [name, ...sources] = directive.split(" ");
      return [name!, sources];
    }),
  );
}

describe("Content Security Policy", () => {
  const policy = directives(
    contentSecurityPolicy({
      supabaseUrl: "https://project.supabase.co",
      siteUrl: "https://example.com",
    }),
  );

  it("loads code, styles, fonts and data from this origin only, with no eval", () => {
    expect(policy.get("default-src")).toEqual(["'self'"]);
    expect(policy.get("script-src")).toEqual(["'self'", "'unsafe-inline'"]);
    expect(policy.get("font-src")).toEqual(["'self'"]);
    expect(policy.get("connect-src")).toEqual(["'self'"]);
  });

  it("allows the Supabase project for images and nothing else", () => {
    expect(policy.get("img-src")).toEqual([
      "'self'",
      "data:",
      "blob:",
      "https://project.supabase.co",
    ]);
    const elsewhere = [...policy].filter(
      ([name, sources]) => name !== "img-src" && sources.some((source) => source.includes("supa")),
    );
    expect(elsewhere).toEqual([]);
  });

  it("lets admin pages reach the signed-upload endpoint, and only that", () => {
    const admin = directives(
      contentSecurityPolicy({ supabaseUrl: "https://project.supabase.co", uploads: true }),
    );
    expect(admin.get("connect-src")).toEqual([
      "'self'",
      "https://project.supabase.co/storage/v1/object/upload/sign/",
    ]);
    // Everything else is the public policy, unchanged.
    const visitor = directives(
      contentSecurityPolicy({ supabaseUrl: "https://project.supabase.co" }),
    );
    for (const [name, sources] of admin) {
      if (name !== "connect-src") expect(sources, name).toEqual(visitor.get(name));
    }
    expect(directives(contentSecurityPolicy({ uploads: true })).get("connect-src")).toEqual([
      "'self'",
    ]);
  });

  it("refuses framing, plugins, foreign form targets and <base> rewrites", () => {
    expect(policy.get("frame-ancestors")).toEqual(["'none'"]);
    expect(policy.get("frame-src")).toEqual(["'none'"]);
    expect(policy.get("object-src")).toEqual(["'none'"]);
    expect(policy.get("form-action")).toEqual(["'self'"]);
    expect(policy.get("base-uri")).toEqual(["'self'"]);
  });

  it("upgrades stray http requests on an https site only", () => {
    expect(policy.has("upgrade-insecure-requests")).toBe(true);
    expect(contentSecurityPolicy({ siteUrl: "http://localhost:3100" })).not.toContain("upgrade");
    expect(contentSecurityPolicy()).not.toContain("upgrade");
  });

  it("allows eval in development only", () => {
    expect(contentSecurityPolicy({ development: true })).toContain("'unsafe-eval'");
    expect(contentSecurityPolicy()).not.toContain("'unsafe-eval'");
  });

  it("ignores a storage address that isn't a web origin", () => {
    for (const supabaseUrl of ["not a url", "javascript:alert(1)", ""]) {
      expect(directives(contentSecurityPolicy({ supabaseUrl })).get("img-src")).toEqual([
        "'self'",
        "data:",
        "blob:",
      ]);
    }
  });
});

describe("security headers", () => {
  it("sends the policy with the usual hardening headers", () => {
    const headers = new Map(securityHeaders().map(({ key, value }) => [key, value]));
    expect(headers.get("Content-Security-Policy")).toBe(contentSecurityPolicy());
    expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(headers.get("X-Frame-Options")).toBe("DENY");
    expect(headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(headers.get("Cross-Origin-Opener-Policy")).toBe("same-origin");
    expect(headers.get("Strict-Transport-Security")).toMatch(/^max-age=\d{8,}; includeSubDomains$/);
    expect(headers.get("Permissions-Policy")).toContain("camera=()");
  });
});

describe("the browser-facing file scan", () => {
  // Assembled at run time, so this file never holds anything that looks like a secret.
  const secretKey = ["sb", "secret", "abcdefghijklmnop"].join("_");
  const token = (role: string) =>
    [{ alg: "HS256", typ: "JWT" }, { role, iss: "supabase" }, { signature: "0123456789" }]
      .map((part) => Buffer.from(JSON.stringify(part)).toString("base64url"))
      .join(".");

  it("recognises secret keys, connection strings, private keys and server-only names", () => {
    expect(scanText(`const key = "${secretKey}";`)).toEqual([
      "a Supabase secret key (sb_secret_…)",
    ]);
    expect(
      scanText(["postgresql://postgres", "hunter2@db.example.com:5432/postgres"].join(":")),
    ).toEqual(["a database connection string with a password"]);
    expect(scanText("-----BEGIN PRIVATE KEY-----")).toEqual(["a private key"]);
    expect(scanText("process.env.SUPABASE_SECRET_KEY")).toEqual([
      "the name of a server-only variable",
    ]);
  });

  it("tells a service-role token from the public one", () => {
    expect(scanText(token("service_role"))).toEqual(["a service-role token"]);
    expect(scanText(token("anon"))).toEqual([]);
  });

  it("finds a configured secret by value, and reports the kind, never the value", () => {
    const value = "correct-horse-battery-staple";
    const problems = scanText(`x="${value}"`, [value]);
    expect(problems).toEqual(["the value of a configured secret"]);
    expect(problems.join(" ")).not.toContain(value);
  });

  it("passes the public values every page carries", () => {
    expect(
      scanText('url:"https://project.supabase.co",key:"sb_publishable_abcdefghijklmnop"'),
    ).toEqual([]);
  });
});

/** Top-level functions of a file, by name, with their body text and whether they are exported. */
function topLevelFunctions(file: string) {
  const source = ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true);
  const functions = new Map<string, { exported: boolean; body: string }>();
  const otherExports: string[] = [];
  for (const statement of source.statements) {
    const exported =
      ts.canHaveModifiers(statement) &&
      (ts.getModifiers(statement) ?? []).some(
        (modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword,
      );
    if (ts.isFunctionDeclaration(statement) && statement.name) {
      functions.set(statement.name.text, {
        exported,
        body: statement.body?.getText(source) ?? "",
      });
    } else if (
      exported &&
      !ts.isTypeAliasDeclaration(statement) &&
      !ts.isInterfaceDeclaration(statement)
    ) {
      otherExports.push(statement.getText(source).slice(0, 60));
    }
  }
  return { functions, otherExports };
}

describe("server actions", () => {
  const actionFiles = APP_SOURCES.filter((file) => /^\s*"use server";/.test(read(file)));
  /** Sign-in, sign-out and the code step: they run before there is an admin session. */
  const BEFORE_SIGN_IN = ["app/admin/actions.ts", "app/admin/two-factor/actions.ts"];

  it("live in the admin area only", () => {
    expect(actionFiles.length).toBeGreaterThan(8);
    for (const file of actionFiles) expect(file).toMatch(/^app\/admin\//);
    for (const file of BEFORE_SIGN_IN) expect(actionFiles).toContain(file);
  });

  it("each check for an admin before doing anything else", () => {
    const unchecked: string[] = [];
    for (const file of actionFiles.filter((file) => !BEFORE_SIGN_IN.includes(file))) {
      const { functions, otherExports } = topLevelFunctions(file);
      // Only function declarations are exported, so every action is covered below.
      expect(otherExports, file).toEqual([]);

      const checks = (name: string, seen = new Set<string>()): boolean => {
        const found = functions.get(name);
        if (!found || seen.has(name)) return false;
        seen.add(name);
        if (/\brequireAdmin\(/.test(found.body)) return true;
        return [...functions.keys()].some(
          (other) => new RegExp(`\\b${other}\\(`).test(found.body) && checks(other, seen),
        );
      };
      for (const [name, { exported }] of functions) {
        if (exported && !checks(name)) unchecked.push(`${file}: ${name}`);
      }
    }
    expect(unchecked).toEqual([]);
  });
});

describe("secrets and raw HTML in the app's source", () => {
  it("reads the secret key in one server-only module", () => {
    const readers = APP_SOURCES.filter((file) => read(file).includes("SUPABASE_SECRET_KEY"));
    expect(readers.filter((file) => /process\.env\.SUPABASE_SECRET_KEY/.test(read(file)))).toEqual([
      "lib/contact/store.ts",
    ]);
    expect(read("lib/contact/store.ts")).toMatch(/^import "server-only";/m);
    for (const file of readers) expect(read(file), file).not.toMatch(/^"use client";/);
  });

  it("never reads the database connection string", () => {
    expect(APP_SOURCES.filter((file) => read(file).includes("SUPABASE_DB_URL"))).toEqual([]);
  });

  it("gives the browser the three public values and the deployment's own address, nothing else", () => {
    const names = new Set(
      APP_SOURCES.flatMap((file) => read(file).match(/NEXT_PUBLIC_[A-Z0-9_]+/g) ?? []),
    );
    // The NEXT_PUBLIC_VERCEL_ values are host names and the environment's name, set by Vercel.
    expect([...names].sort()).toEqual([
      "NEXT_PUBLIC_SITE_URL",
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_VERCEL_BRANCH_URL",
      "NEXT_PUBLIC_VERCEL_ENV",
      "NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL",
      "NEXT_PUBLIC_VERCEL_URL",
    ]);
  });

  it("writes raw HTML in one place: the escaped JSON-LD tag", () => {
    const raw = APP_SOURCES.filter((file) =>
      /dangerouslySetInnerHTML|\.innerHTML\b/.test(read(file)),
    );
    expect(raw).toEqual(["components/content/json-ld.tsx"]);
    expect(APP_SOURCES.filter((file) => /\beval\(|new Function\(/.test(read(file)))).toEqual([]);
  });
});
