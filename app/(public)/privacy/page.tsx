import type { Metadata } from "next";
import { PageShell } from "@/components/layout/page-shell";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <PageShell eyebrow="Privacy" title="Privacy">
      <p>Written in Phase 9 to match the implemented contact form exactly.</p>
    </PageShell>
  );
}
