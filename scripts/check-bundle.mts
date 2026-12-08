/**
 * Checks that the last build sends no secret to browsers: no secret key,
 * connection string, service-role token or source map in the static assets,
 * the public folder or the prerendered pages.
 *
 *   pnpm build && pnpm check:bundle
 *
 * The real values from .env.local and the running local stack are looked for
 * too, when present. Nothing found is ever printed, only where it was found.
 */
import { existsSync } from "node:fs";
import path from "node:path";
import { scanBuild } from "./lib/bundle-scan.mts";
import { readLocalStack } from "./lib/supabase-cli.mts";

const root = path.join(import.meta.dirname, "..");
if (!existsSync(path.join(root, ".next", "static"))) {
  console.error("No build found. Run `pnpm build` first.");
  process.exit(1);
}

try {
  process.loadEnvFile(path.join(root, ".env.local"));
} catch {
  // No .env.local (CI): the shape checks still run.
}
let localSecret: string | undefined;
try {
  localSecret = readLocalStack()?.secretKey;
} catch {
  // No Supabase CLI: nothing more to look for.
}
const secrets = [process.env.SUPABASE_SECRET_KEY, process.env.SUPABASE_DB_URL, localSecret].filter(
  (value): value is string => Boolean(value),
);

const { files, findings } = scanBuild(root, secrets);
for (const { file, problem } of findings) console.error(`FAIL  ${file}: ${problem}`);
console.log(
  findings.length === 0
    ? `${files} browser-facing files checked: no secrets, no source maps.`
    : `${findings.length} problem(s) in ${files} browser-facing files.`,
);
process.exit(findings.length === 0 ? 0 : 1);
