import { NextResponse, type NextRequest } from "next/server";
import { isKnownProjectSlug } from "@/lib/content/projects";
import { updateAdminSession } from "@/lib/supabase/proxy-session";

/**
 * 1. /projects/:slug — with Cache Components, a request-time `notFound()` streams
 *    after a 200 shell ("soft 404"). Checking slugs here returns a real 404.
 *    Phase 5: replace the seed lookup with a cached list of published slugs.
 * 2. /admin/* — refresh the Supabase session and redirect signed-out visitors
 *    before rendering. Authorization itself happens server-side and in RLS.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/admin")) {
    return updateAdminSession(request);
  }

  const slug = pathname.split("/")[2];
  if (pathname.startsWith("/projects/") && slug && !isKnownProjectSlug(slug)) {
    return NextResponse.rewrite(new URL("/__not-found", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/projects/:slug", "/admin/:path*"],
};
