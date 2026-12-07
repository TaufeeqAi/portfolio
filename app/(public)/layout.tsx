import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

/**
 * Every public page is fully static: built from cached content at build time and
 * refreshed by cache tag when content changes (lib/content/tags.ts). The build
 * fails if a public page reads cookies, headers, or uncached data.
 */
export const ensureStatic = "navigation";

export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex flex-1 flex-col">
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
