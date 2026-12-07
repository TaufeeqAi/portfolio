import { NextResponse, type NextRequest } from "next/server";
import { publishedSlugGate } from "@/lib/content/slug-gate";
import { updateAdminSession } from "@/lib/supabase/proxy-session";

/**
 * 1. /projects/:slug — answer unknown and unpublished slugs with a real 404
 *    before rendering, so they never reach the database or create cache
 *    entries. Published slugs come from a short in-memory list
 *    (lib/content/slug-gate.ts). If that list can't be loaded the request
 *    continues, and the page itself still calls notFound().
 * 2. /admin/* — refresh the Supabase session before rendering; send signed-out
 *    visitors to the login page, password-only sessions that still owe their
 *    authenticator code (two-step sign-in on) to /admin/two-factor, and
 *    non-admins back to the login page. Authorization itself happens
 *    server-side and in RLS.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/admin")) {
    return updateAdminSession(request);
  }

  const slug = pathname.split("/")[2];
  if (pathname.startsWith("/projects/") && slug) {
    // Compared as sent: a valid slug never needs percent-encoding.
    if ((await publishedSlugGate.check(slug)) === "unknown") {
      return NextResponse.rewrite(new URL("/__not-found", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/projects/:slug", "/admin/:path*"],
};
