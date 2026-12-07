import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";

export const metadata: Metadata = pageMetadata({
  title: "Privacy",
  description: "What this site collects about visitors: no cookies, no analytics, and no tracking.",
  path: "/privacy",
});

/**
 * Describes the site exactly as built. Update it whenever data handling changes,
 * and before the contact form (Phase 9) goes live.
 */
export default function PrivacyPage() {
  return (
    <Container className="py-16 md:py-24">
      <SectionHeading level={1} eyebrow="Privacy" title="Privacy" />
      <div className="text-text-muted mt-10 max-w-[68ch] space-y-8 text-[1.0625rem]">
        <section aria-labelledby="visitors-heading" className="space-y-3">
          <h2 id="visitors-heading" className="text-text text-2xl font-semibold">
            Visitors
          </h2>
          <p>
            This site doesn&apos;t set cookies for visitors, doesn&apos;t use analytics or tracking
            scripts, and doesn&apos;t embed third-party content. Fonts are served from this site.
          </p>
          <p>
            Like any website, the hosting provider receives standard request information, such as
            your IP address and browser type, to deliver and protect the site. Images and documents
            uploaded to the site, such as a résumé PDF, are served from its storage provider,
            Supabase, which receives the same kind of request information.
          </p>
        </section>
        <section aria-labelledby="contact-heading" className="space-y-3">
          <h2 id="contact-heading" className="text-text text-2xl font-semibold">
            Contacting me
          </h2>
          <p>
            If you email me or message me on another platform, I use what you send only to reply to
            you.
          </p>
        </section>
        <section aria-labelledby="admin-heading" className="space-y-3">
          <h2 id="admin-heading" className="text-text text-2xl font-semibold">
            Site administration
          </h2>
          <p>
            The site has a private area for its owner. Its sign-in uses cookies, which are only set
            for that area and never for visitors.
          </p>
        </section>
      </div>
    </Container>
  );
}
