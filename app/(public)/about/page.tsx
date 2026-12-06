import type { Metadata } from "next";
import { PageShell } from "@/components/layout/page-shell";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <PageShell eyebrow="About" title="About">
      <p>B.Tech in Data Science, Maharishi University of Information Technology (2019–2023).</p>
    </PageShell>
  );
}
