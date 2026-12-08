import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { getProfile } from "@/lib/content/queries";
import { pageMetadata } from "@/lib/seo";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";

export const metadata: Metadata = pageMetadata({
  title: "Privacy",
  description:
    "What this site collects: what you send through the contact form, and nothing else. No cookies, analytics or tracking.",
  path: "/privacy",
});

/**
 * Describes the site exactly as built (docs/contact-form.md). Update it in the
 * same change as anything that alters what is collected or how long it is kept.
 */
export default async function PrivacyPage() {
  const { contactEmail } = await getProfile();
  const emailLink = contactEmail ? (
    <a
      href={`mailto:${contactEmail}`}
      className="text-accent hover:text-focus wrap-anywhere underline underline-offset-4"
    >
      {contactEmail}
    </a>
  ) : null;

  return (
    <Container className="py-16 md:py-24">
      <SectionHeading level={1} eyebrow="Privacy" title="Privacy" />
      <div className="text-text-muted mt-10 max-w-[68ch] space-y-10 text-[1.0625rem] leading-relaxed">
        <Section id="visitors" title="Visitors">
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
        </Section>

        <Section id="contact-form" title="The contact form">
          <p>
            The{" "}
            <Link
              href="/contact"
              className="text-accent hover:text-focus underline underline-offset-4"
            >
              contact form
            </Link>{" "}
            collects your name, your email address, the reason for getting in touch if you choose
            one, and your message. Nothing else: no phone number and no attachments.
          </p>
          <p>
            I use them only to read your message and reply to you by email. They aren&apos;t added
            to a mailing list or shared with anyone.
          </p>
          <p>
            Messages are stored in the site&apos;s database, hosted by Supabase, and only I can read
            them, in the site&apos;s private admin area. No copy is emailed anywhere.
          </p>
          <p>
            A message is deleted automatically 12 months after it arrives, or sooner if you ask or I
            no longer need it.
          </p>
        </Section>

        <Section id="spam" title="Keeping out spam">
          <p>
            The form limits how many messages each connection can send. To count them, it keeps a
            keyed hash of your IP address with the time you sent your message: a code made from the
            address with a secret key, not the address itself. It is stored apart from your message
            and deleted after a day.
          </p>
          <p>
            The form also has a field that people never see. If it is filled in, the message is
            refused. No outside spam-checking service is used.
          </p>
        </Section>

        <Section id="other-channels" title="Email and other platforms">
          <p>
            If you email me or message me on another platform, I use what you send only to reply to
            you.
          </p>
        </Section>

        <Section id="your-messages" title="Your messages">
          <p>
            To see or delete what you sent,{" "}
            {emailLink ? <>email me at {emailLink}</> : "send a message through the form"} and
            I&apos;ll take care of it.
          </p>
        </Section>

        <Section id="admin" title="Site administration">
          <p>
            The site has a private area for its owner. Its sign-in uses cookies, which are only set
            for that area and never for visitors.
          </p>
        </Section>
      </div>
    </Container>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`${id}-heading`} className="space-y-3">
      <h2 id={`${id}-heading`} className="text-text text-2xl font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}
