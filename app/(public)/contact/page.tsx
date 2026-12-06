import type { Metadata } from "next";
import { PageShell } from "@/components/layout/page-shell";

export const metadata: Metadata = { title: "Contact" };

export default function ContactPage() {
  return (
    <PageShell eyebrow="Contact" title="Let's build something intelligent.">
      <p>The contact form arrives in Phase 9.</p>
    </PageShell>
  );
}
