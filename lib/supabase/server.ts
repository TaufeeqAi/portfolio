import "server-only";
import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import type { Database } from "./database.types";
import { getSupabasePublicEnv } from "./env";

/**
 * Per-request client bound to the visitor's auth cookies. Queries run as that
 * user, so row-level security applies. Create a new client for every request.
 *
 * Reading cookies is request-time data: with Cache Components enabled, call this
 * only inside a <Suspense> boundary, a Server Action, or a Route Handler.
 */
export async function createSupabaseServerClient() {
  const cookieStore = await cookies();
  // With Partial Prefetching, cookies() can resolve during a runtime prerender.
  // The auth client reads Date.now() to check token expiry, so defer to request
  // time first (node_modules/next/dist/docs/app/api-reference/functions/io.md).
  await io();
  const { url, publishableKey } = getSupabasePublicEnv();

  return createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components cannot write cookies. proxy.ts refreshes the
          // session on admin routes before rendering, so this is safe to skip.
        }
      },
    },
  });
}

export type SupabaseServerClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;
