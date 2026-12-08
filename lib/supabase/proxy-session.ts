import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { sessionCookieOptions } from "./cookie-options";
import type { Database } from "./database.types";
import { getSupabasePublicEnv } from "./env";

const LOGIN_PATH = "/admin/login";
const TWO_FACTOR_PATH = "/admin/two-factor";

/**
 * Runs in proxy.ts for /admin routes, before any rendering starts:
 *  - refreshes the Supabase session and writes rotated cookies to the response
 *  - sends visitors without a valid session to the login page with a real redirect
 *  - sends a password-only (aal1) session that still owes its authenticator code
 *    to the code prompt, and one that isn't an admin's to the login page
 *  - marks every admin response private and non-indexable
 *
 * Whether an aal1 session owes a code depends on the database (is two-step
 * sign-in on?), so the gate asks public.admin_access() for those sessions only.
 * Redirecting here, before anything renders, keeps admin pages from starting to
 * render for sessions that can't use them. This is still a first gate, not the
 * authorization boundary: every page and action checks again on the server
 * (lib/auth/admin.ts), and RLS enforces the rule.
 */
export async function updateAdminSession(request: NextRequest): Promise<NextResponse> {
  const { url, publishableKey } = getSupabasePublicEnv();
  let response = NextResponse.next({ request });
  const https = request.nextUrl.protocol === "https:";

  const supabase = createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, sessionCookieOptions(options, https));
        }
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
      },
    },
  });

  // Must run before the response is produced so a refreshed token is persisted.
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const path = request.nextUrl.pathname;

  if (!claims?.sub) {
    return path === LOGIN_PATH
      ? withAdminHeaders(response)
      : redirectTo(LOGIN_PATH, request, response);
  }

  // The login page and the code prompt handle every session state themselves.
  // A database error lets the request through: the page's own check fails
  // closed and says what's wrong.
  if (claims.aal !== "aal2" && path !== LOGIN_PATH && path !== TWO_FACTOR_PATH) {
    const { data: access, error } = await supabase.rpc("admin_access");
    if (!error && access === "needs-second-factor") {
      return redirectTo(TWO_FACTOR_PATH, request, response);
    }
    if (!error && access === "not-admin") {
      return redirectTo(LOGIN_PATH, request, response, "?error=not-authorized");
    }
  }

  return withAdminHeaders(response);
}

function redirectTo(
  pathname: string,
  request: NextRequest,
  response: NextResponse,
  search = "",
): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = search;
  const redirect = NextResponse.redirect(url);
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  return withAdminHeaders(redirect);
}

function withAdminHeaders(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}
