import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

/**
 * Looks through everything a build would send to a browser for anything that
 * must stay on the server: secret-key and connection-string shapes, a
 * service-role token, the real secret values when they are known, and published
 * source maps. Findings name the file and the kind of leak, never the value.
 */

export type BundleFinding = { file: string; problem: string };

/** Prerendered output that is served as is, next to the static assets. */
const SERVED_EXTENSIONS = new Set([".html", ".rsc", ".body", ".meta"]);

function walk(dir: string): string[] {
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return [];
  }
  return entries.flatMap((entry) => {
    const full = path.join(dir, entry);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

/** Every file of a build that reaches browsers: static assets, public files, prerendered pages. */
export function servedFiles(root: string): string[] {
  return [
    ...walk(path.join(root, ".next", "static")),
    ...walk(path.join(root, "public")),
    ...walk(path.join(root, ".next", "server", "app")).filter((file) =>
      SERVED_EXTENSIONS.has(path.extname(file)),
    ),
  ];
}

function isServiceRoleToken(token: string): boolean {
  const payload = token.split(".")[1];
  if (!payload) return false;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      role?: unknown;
    };
    return claims.role === "service_role";
  } catch {
    return false;
  }
}

const SHAPES: { problem: string; pattern: RegExp }[] = [
  { problem: "a Supabase secret key (sb_secret_…)", pattern: /sb_secret_[A-Za-z0-9_-]{8,}/ },
  {
    problem: "a database connection string with a password",
    pattern: /postgres(?:ql)?:\/\/[^\s"'`:@/]+:[^\s"'`@/]+@/,
  },
  { problem: "a private key", pattern: /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/ },
  {
    problem: "the name of a server-only variable",
    pattern: /SUPABASE_SECRET_KEY|SUPABASE_DB_URL/,
  },
];

const JWT = /eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g;

/** What one served file gives away. `secrets` are real values to look for, when known. */
export function scanText(text: string, secrets: readonly string[] = []): string[] {
  const problems = SHAPES.filter(({ pattern }) => pattern.test(text)).map(({ problem }) => problem);
  if ((text.match(JWT) ?? []).some(isServiceRoleToken)) problems.push("a service-role token");
  if (secrets.some((secret) => secret.length >= 12 && text.includes(secret))) {
    problems.push("the value of a configured secret");
  }
  return problems;
}

export function scanBuild(
  root: string,
  secrets: readonly string[] = [],
): { files: number; findings: BundleFinding[] } {
  const files = servedFiles(root);
  const findings: BundleFinding[] = [];
  for (const file of files) {
    const relative = path.relative(root, file).replaceAll("\\", "/");
    if (file.endsWith(".map")) {
      findings.push({ file: relative, problem: "a published source map" });
      continue;
    }
    for (const problem of scanText(readFileSync(file, "latin1"), secrets)) {
      findings.push({ file: relative, problem });
    }
  }
  return { files: files.length, findings };
}
