import { NextResponse, type NextRequest } from "next/server";
import { isKnownProjectSlug } from "@/lib/content/projects";

/**
 * With Cache Components, a request-time `notFound()` streams after a 200 shell
 * ("soft 404"). Checking project slugs here, before streaming, returns a real 404.
 * Phase 5: replace the seed lookup with a cached list of published slugs from Supabase.
 */
export function proxy(request: NextRequest) {
  const slug = request.nextUrl.pathname.split("/")[2];
  if (slug && !isKnownProjectSlug(slug)) {
    return NextResponse.rewrite(new URL("/__not-found", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: "/projects/:slug",
};
