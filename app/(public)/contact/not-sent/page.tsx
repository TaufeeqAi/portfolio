import type { Metadata } from "next";
import { CircleAlert } from "lucide-react";
import { getProfile } from "@/lib/content/queries";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = {
  title: "Message not sent",
  robots: { index: false, follow: true },
};

/**
 * Where the contact form lands after a plain form post (no JavaScript) that
 * didn't store a message. The page is static, so it lists the possible causes
 * rather than the one that happened; with JavaScript the form names it.
 */
export default async function MessageNotSentPage() {
  const { contactEmail } = await getProfile();
  return (
    <Container className="py-16 md:py-24">
      <div className="max-w-2xl">
        <CircleAlert aria-hidden="true" className="text-danger size-7" />
        <h1 className="mt-4 text-4xl font-semibold">Your message wasn&apos;t sent</h1>
        <p className="text-text-muted mt-4 text-[1.0625rem] leading-relaxed">
          Nothing was delivered. Usually that&apos;s because a field was empty or too long, or
          several messages came from your connection in a short time. Sometimes the inbox can&apos;t
          be reached for a few minutes.
        </p>
        <p className="text-text-muted mt-4 text-[1.0625rem] leading-relaxed">
          Your browser&apos;s back button usually returns to the form with your text still in it.
          {contactEmail ? (
            <>
              {" "}
              You can also email me at{" "}
              <a
                href={`mailto:${contactEmail}`}
                className="text-accent hover:text-focus wrap-anywhere underline underline-offset-4"
              >
                {contactEmail}
              </a>
              .
            </>
          ) : null}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href="/contact">Back to the form</ButtonLink>
        </div>
      </div>
    </Container>
  );
}
