import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { Eyebrow } from "@/components/ui/section-heading";

export function NotFoundContent() {
  return (
    <Container className="flex flex-1 flex-col justify-center py-24 md:py-32">
      <Eyebrow>404</Eyebrow>
      <h1 className="mt-4 text-[clamp(2.25rem,5vw,3.5rem)] font-semibold">
        This page isn&apos;t part of the system.
      </h1>
      <p className="text-text-muted mt-6 max-w-[56ch] text-lg">
        The link may be mistyped, or the page may have moved. The case studies are all on the work
        page.
      </p>
      <div className="mt-10 flex flex-col gap-3 sm:flex-row">
        <ButtonLink href="/projects">Selected work</ButtonLink>
        <ButtonLink href="/" variant="secondary">
          Home
        </ButtonLink>
      </div>
    </Container>
  );
}
