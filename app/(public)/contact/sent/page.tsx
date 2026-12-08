import type { Metadata } from "next";
import { CircleCheck } from "lucide-react";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = {
  title: "Message sent",
  robots: { index: false, follow: true },
};

/**
 * Where the contact form lands after a plain form post (no JavaScript), once
 * the route has stored the message. With JavaScript the form says so in place.
 */
export default function MessageSentPage() {
  return (
    <Container className="py-16 md:py-24">
      <div className="max-w-2xl">
        <CircleCheck aria-hidden="true" className="text-accent size-7" />
        <h1 className="mt-4 text-4xl font-semibold">Message sent</h1>
        <p className="text-text-muted mt-4 text-[1.0625rem] leading-relaxed">
          Thanks. Your message is in my inbox, and I&apos;ll reply to the email address you gave.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href="/projects">See the work</ButtonLink>
          <ButtonLink href="/" variant="secondary">
            Home
          </ButtonLink>
        </div>
      </div>
    </Container>
  );
}
