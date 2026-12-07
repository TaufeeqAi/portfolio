/**
 * Runs `next dev` against the LOCAL Supabase stack (`pnpm db:start`) without
 * editing .env.local: the stack's URL and publishable key are set on this
 * process, and Next.js never overrides a variable that is already set.
 *
 *   pnpm dev:local             http://localhost:3000
 *   pnpm dev:local -p 3001     extra flags go to `next dev`
 *
 * The local seed publishes the five case studies, so this is the way to review
 * the public site with content while the hosted project has none published.
 */
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { supabaseCli } from "./lib/supabase-cli.mts";

const { command, prefixArgs } = supabaseCli();
const status = spawnSync(command, [...prefixArgs, "status", "-o", "json"], {
  encoding: "utf8",
  shell: false,
});

let stack: { API_URL?: unknown; PUBLISHABLE_KEY?: unknown } = {};
try {
  stack = JSON.parse(status.stdout);
} catch {
  // Not JSON: the stack is stopped or Docker isn't running.
}
if (typeof stack.API_URL !== "string" || typeof stack.PUBLISHABLE_KEY !== "string") {
  console.error("The local Supabase stack isn't running. Start it with `pnpm db:start`.");
  process.exit(1);
}

console.log(`Using the local stack at ${stack.API_URL}`);
const nextBin = createRequire(import.meta.url).resolve("next/dist/bin/next");
const result = spawnSync(process.execPath, [nextBin, "dev", ...process.argv.slice(2)], {
  stdio: "inherit",
  shell: false,
  env: {
    ...process.env,
    NEXT_PUBLIC_SUPABASE_URL: stack.API_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: stack.PUBLISHABLE_KEY,
  },
});
process.exit(result.status ?? 1);
