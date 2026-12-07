import type { Metadata } from "next";
import { getProfile, getSocialLinks } from "@/lib/content/queries";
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
  const [profile, links] = await Promise.all([getProfile(), getSocialLinks()]);
  return (
    <Container className="py-16 md:py-24">
      <SectionHeading
        level={1}
        eyebrow="Contact"
        title="Let's build something intelligent."
        intro="For roles, collaborations, or questions about a case study, reach me directly through any of these."
      />
      <div className="mt-12 max-w-3xl">
        <ContactMethods email={profile.contactEmail} links={links} />
      </div>
    </Container>
  );
}
