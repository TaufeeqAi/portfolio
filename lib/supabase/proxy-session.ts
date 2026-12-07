import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabasePublicEnv } from "./env";

const LOGIN_PATH = "/admin/login";
const TWO_FACTOR_PATH = "/admin/two-factor";

/**
 * Runs in proxy.ts for /admin routes, before any rendering starts:
 *  - refreshes the Supabase session and writes rotated cookies to the response
 *  - sends visitors without a valid session to the login page with a real redirect
 *  - sends sessions without a verified second factor (aal1) to the code prompt
 *  - marks every admin response private and non-indexable
 *
 * This is a fast first gate, not the authorization boundary. Admin status is
 * checked again on the server (lib/auth/admin.ts) and enforced by RLS.
 */
export async function updateAdminSession(request: NextRequest): Promise<NextResponse> {
  const { url, publishableKey } = getSupabasePublicEnv();
  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
      },
    },
  });

  // Must run before the response is produced so a refreshed token is persisted.
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const path = request.nextUrl.pathname;

  if (!claims?.sub && path !== LOGIN_PATH) return redirectTo(LOGIN_PATH, request, response);
  // The code prompt decides what a signed-in non-admin sees (a notice on the login page).
  if (claims?.sub && claims.aal !== "aal2" && path !== LOGIN_PATH && path !== TWO_FACTOR_PATH) {
    return redirectTo(TWO_FACTOR_PATH, request, response);
  }

  return withAdminHeaders(response);
}

function redirectTo(pathname: string, request: NextRequest, response: NextResponse): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  const redirect = NextResponse.redirect(url);
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  return withAdminHeaders(redirect);
}

function withAdminHeaders(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}
