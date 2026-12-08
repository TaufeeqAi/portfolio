import { execSync } from "node:child_process";

/**
 * Admin end-to-end tests run only against the LOCAL Supabase stack (`pnpm db:start`).
 * They create their own throwaway accounts there and never touch the hosted project.
 */
export type LocalSupabase = {
  url: string;
  publishableKey: string;
  secretKey: string;
  /** The local database itself, for what the API can't reach (the private schema). */
  dbUrl: string | null;
};

// Local-only accounts, created by global-setup.ts in the local stack.
export type E2EAccount = { email: string; password: string };

/**
 * One admin per spec file. Supabase Auth ends an account's password-only
 * sessions whenever another of its sessions completes the code step, so specs
 * running in parallel must not share an admin. Every admin starts each run with
 * two-step sign-in on (global-setup.ts).
 */
export const E2E_ADMIN: E2EAccount = {
  email: "e2e-admin@portfolio.test",
  password: "local-only-e2e-admin-password",
};
export const E2E_STORAGE_ADMIN: E2EAccount = {
  email: "e2e-storage-admin@portfolio.test",
  password: "local-only-e2e-storage-admin-password",
};
export const E2E_CMS_ADMIN: E2EAccount = {
  email: "e2e-cms-admin@portfolio.test",
  password: "local-only-e2e-cms-admin-password",
};
/** Turns two-step sign-in off and on again, so no other spec may use it. */
export const E2E_2FA_ADMIN: E2EAccount = {
  email: "e2e-2fa-admin@portfolio.test",
  password: "local-only-e2e-2fa-admin-password",
};
export const E2E_ADMINS = [E2E_ADMIN, E2E_STORAGE_ADMIN, E2E_CMS_ADMIN, E2E_2FA_ADMIN];

export const E2E_VISITOR: E2EAccount = {
  email: "e2e-visitor@portfolio.test",
  password: "local-only-e2e-visitor-password",
};

/** A draft project created by global-setup.ts: it must never be reachable publicly. */
export const E2E_DRAFT_SLUG = "e2e-draft-project";

const LOCAL_API_URL = /^http:\/\/(127\.0\.0\.1|localhost):\d+$/;
const LOCAL_DB_URL = /^postgres(ql)?:\/\/[^@/]+@(127\.0\.0\.1|localhost):\d+\/postgres$/;

/** Contact messages sent by the e2e specs use this domain, so teardown can find them. */
export const E2E_MAIL_DOMAIN = "e2e.portfolio.test";

/**
 * Reads the running local stack once, in the Playwright main process, and passes it to
 * workers through the environment. Returns null when the stack is not running, so
 * admin specs skip instead of failing.
 */
export function resolveLocalSupabase(): LocalSupabase | null {
  if (process.env.E2E_SUPABASE_URL === undefined) {
    let status: Record<string, unknown> = {};
    try {
      // The CLI is a .cmd shim on Windows, so this needs a shell. The command is constant.
      status = JSON.parse(
        execSync("supabase status -o json", {
          encoding: "utf8",
          stdio: ["ignore", "pipe", "ignore"],
          timeout: 60_000,
        }),
      );
    } catch {
      // CLI missing or stack stopped.
    }
    process.env.E2E_SUPABASE_URL = typeof status.API_URL === "string" ? status.API_URL : "";
    process.env.E2E_SUPABASE_PUBLISHABLE_KEY =
      typeof status.PUBLISHABLE_KEY === "string" ? status.PUBLISHABLE_KEY : "";
    process.env.E2E_SUPABASE_SECRET_KEY =
      typeof status.SECRET_KEY === "string" ? status.SECRET_KEY : "";
    process.env.E2E_SUPABASE_DB_URL = typeof status.DB_URL === "string" ? status.DB_URL : "";
  }

  const url = process.env.E2E_SUPABASE_URL ?? "";
  const publishableKey = process.env.E2E_SUPABASE_PUBLISHABLE_KEY ?? "";
  const secretKey = process.env.E2E_SUPABASE_SECRET_KEY ?? "";
  const dbUrl = process.env.E2E_SUPABASE_DB_URL ?? "";
  if (!LOCAL_API_URL.test(url) || !publishableKey || !secretKey) return null;
  return { url, publishableKey, secretKey, dbUrl: LOCAL_DB_URL.test(dbUrl) ? dbUrl : null };
}
