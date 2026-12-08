import type { SocialLink } from "@/lib/content/types";
import { ContactMethods } from "@/components/content/contact-methods";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";

/** Contact (spec §8 D). Direct methods only until the contact form is built; both halves reveal on scroll. */
export function ContactCta({ email, links }: { email: string | null; links: SocialLink[] }) {
  return (
    <section aria-labelledby="contact-heading" className="py-20 md:py-28">
      <Container className="grid gap-10 lg:grid-cols-12">
        <SectionHeading
          id="contact-heading"
          reveal
          eyebrow="Contact"
          title="Let's build something intelligent."
          intro="For roles, collaborations, or questions about a case study."
          className="lg:col-span-5"
        />
        <div data-reveal className="lg:col-span-7 lg:pt-12">
          <ContactMethods email={email} links={links} />
        </div>
      </Container>
    </section>
  );
}
