import type { Metadata } from "next";
import { getProfile, getSiteSettings, getSocialLinks } from "@/lib/content/queries";
import { pageMetadata } from "@/lib/seo";
import { ContactMethods } from "@/components/content/contact-methods";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";

export const metadata: Metadata = pageMetadata({
  title: "Contact",
  description:
    "How to reach Taufeeq Ahmad about AI engineering roles, collaborations, or a case study.",
  path: "/contact",
});

export default async function ContactPage() {
  const [profile, links, settings] = await Promise.all([
    getProfile(),
    getSocialLinks(),
    getSiteSettings(),
  ]);
  return (
    <Container className="py-16 md:py-24">
      <SectionHeading
        level={1}
        eyebrow="Contact"
        title={settings.contact.headline}
        intro={settings.contact.intro || undefined}
      />
      <div className="mt-12 max-w-3xl">
        <ContactMethods email={profile.contactEmail} links={links} />
      </div>
    </Container>
  );
}
