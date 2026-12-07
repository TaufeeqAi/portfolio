import type { Metadata } from "next";
import { NotFoundContent } from "@/components/layout/not-found-content";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

export const metadata: Metadata = { title: "Not found" };

/**
 * Unmatched URLs and the proxy's 404 rewrite for unknown project slugs. It renders
 * outside the public layout, so it brings its own header and footer. The browser
 * URL differs from the route rendered here, so the nav doesn't mark an active page.
 */
export default function NotFound() {
  return (
    <>
      <SiteHeader highlightActive={false} />
      <main id="main" className="flex flex-1 flex-col">
        <NotFoundContent />
      </main>
      <SiteFooter />
    </>
  );
}
