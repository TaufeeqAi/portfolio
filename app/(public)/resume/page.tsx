import type { Metadata } from "next";
import { PageShell } from "@/components/layout/page-shell";

export const metadata: Metadata = { title: "Résumé" };

export default function ResumePage() {
  return (
    <PageShell eyebrow="Résumé" title="Résumé">
      <p>
        The download is enabled once the corrected résumé (internal draft) is approved and exported
        to PDF.
      </p>
    </PageShell>
  );
}
