import type { Metadata } from "next";
import { getProfile, getSiteSettings, getSocialLinks } from "@/lib/content/queries";
import { isContactFormEnabled } from "@/lib/contact/store";
import { pageMetadata } from "@/lib/seo";
import { ContactForm } from "@/components/contact/contact-form";
import { ContactMethods } from "@/components/content/contact-methods";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";

export const metadata: Metadata = pageMetadata({
  title: "Contact",
  description:
    "How to reach Taufeeq Ahmad about AI engineering roles, collaborations, or a case study.",
  path: "/contact",
});

/**
 * Prerendered. The form appears only when the server can store messages
 * (SUPABASE_SECRET_KEY is set); otherwise the direct methods carry the page.
 */
export default async function ContactPage() {
  const [profile, links, settings] = await Promise.all([
    getProfile(),
    getSocialLinks(),
    getSiteSettings(),
  ]);
  const formEnabled = isContactFormEnabled();

  return (
    <Container className="py-16 md:py-24">
      <SectionHeading
        level={1}
        eyebrow="Contact"
        title={settings.contact.headline}
        intro={settings.contact.intro || undefined}
      />
      {formEnabled ? (
        <div className="mt-12 grid gap-14 lg:grid-cols-12 lg:gap-16">
          <section aria-labelledby="message-heading" className="lg:col-span-7">
            <h2 id="message-heading" className="text-2xl font-semibold">
              Send a message
            </h2>
            <div className="mt-6">
              <ContactForm fallbackEmail={profile.contactEmail} />
            </div>
          </section>
          <section aria-labelledby="direct-heading" className="lg:col-span-5">
            <h2 id="direct-heading" className="text-2xl font-semibold">
              Or reach me directly
            </h2>
            <div className="mt-6">
              <ContactMethods email={profile.contactEmail} links={links} stacked />
            </div>
          </section>
        </div>
      ) : (
        <div className="mt-12 max-w-3xl">
          <ContactMethods email={profile.contactEmail} links={links} />
        </div>
      )}
    </Container>
  );
}
