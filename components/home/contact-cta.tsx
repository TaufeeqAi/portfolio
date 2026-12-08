import type { SocialLink } from "@/lib/content/types";
import { ContactMethods } from "@/components/content/contact-methods";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";

/**
 * Contact (spec §8 D): the direct methods, and a way to the contact form when
 * it is switched on. The form itself lives on /contact, so the home page
 * doesn't load it. Both halves reveal on scroll.
 */
export function ContactCta({
  email,
  links,
  formEnabled,
}: {
  email: string | null;
  links: SocialLink[];
  formEnabled: boolean;
}) {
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
          {formEnabled ? (
            <ButtonLink href="/contact" className="mb-6">
              Send a message
            </ButtonLink>
          ) : null}
          <ContactMethods email={email} links={links} />
        </div>
      </Container>
    </section>
  );
}
