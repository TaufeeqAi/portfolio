import { defineConfig, devices } from "@playwright/test";
import { resolveLocalSupabase } from "./tests/e2e/support/local-supabase";

// A dedicated port, so a running `pnpm dev` (which uses the hosted project) is never reused.
const PORT = 3100;
const baseURL = `http://localhost:${PORT}`;

// When the local stack is running, the app under test is built against it.
// Note: this overwrites .next with a local-stack build; run `pnpm build` before `pnpm start`.
const supabase = resolveLocalSupabase();

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  // Sign-in flows chain several auth round trips (action, redirect, session check, redirect);
  // with every worker sharing one server and the Docker stack, 5s is too tight locally.
  expect: { timeout: 10_000 },
  globalSetup: "./tests/e2e/global-setup.ts",
  globalTeardown: "./tests/e2e/global-teardown.ts",
  use: { baseURL, trace: "on-first-retry" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, testIgnore: /admin-cms\.spec\.ts/ },
    // Auth flows don't depend on the viewport; keep sign-ins under the auth rate limit.
    { name: "mobile", use: { ...devices["Pixel 7"] }, testIgnore: /admin-.*\.spec\.ts/ },
    // The CMS spec publishes and edits content that the public specs count and read,
    // so it runs once they are done.
    {
      name: "cms",
      use: { ...devices["Desktop Chrome"] },
      testMatch: /admin-cms\.spec\.ts/,
      dependencies: ["desktop", "mobile"],
    },
  ],
  webServer: {
    command: `pnpm build && pnpm exec next start -p ${PORT}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
    env: {
      NEXT_PUBLIC_SITE_URL: baseURL,
      ...(supabase
        ? {
            NEXT_PUBLIC_SUPABASE_URL: supabase.url,
            NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: supabase.publishableKey,
            // The local stack's fixed demo key: it switches the contact form on.
            SUPABASE_SECRET_KEY: supabase.secretKey,
          }
        : {}),
    },
  },
});
