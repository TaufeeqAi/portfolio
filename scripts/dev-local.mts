/**
 * Runs `next dev` against the LOCAL Supabase stack (`pnpm db:start`) without
 * editing .env.local: the stack's URL and keys are set on this process, and
 * Next.js never overrides a variable that is already set. The secret key
 * switches the contact form on, storing messages in the local inbox.
 *
 *   pnpm dev:local             http://localhost:3000
 *   pnpm dev:local -p 3001     extra flags go to `next dev`
 *
 * The local seed publishes the five case studies, so this is the way to review
 * the public site with content while the hosted project has none published.
 */
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { readLocalStack } from "./lib/supabase-cli.mts";

const stack = readLocalStack();
if (!stack) {
  console.error("The local Supabase stack isn't running. Start it with `pnpm db:start`.");
  process.exit(1);
}

// Sign-in uses this stack's accounts too, not the hosted project's: create yours
// once with `pnpm admin:password <email> --local`, then `pnpm admin:grant <email> --local`.
console.log(`Using the local stack at ${stack.apiUrl} (local accounts only)`);
const nextBin = createRequire(import.meta.url).resolve("next/dist/bin/next");
const result = spawnSync(process.execPath, [nextBin, "dev", ...process.argv.slice(2)], {
  stdio: "inherit",
  shell: false,
  env: {
    ...process.env,
    NEXT_PUBLIC_SUPABASE_URL: stack.apiUrl,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: stack.publishableKey,
    SUPABASE_SECRET_KEY: stack.secretKey,
  },
});
process.exit(result.status ?? 1);
