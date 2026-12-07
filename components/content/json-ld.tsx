import { jsonLdString } from "@/lib/seo";

/** Structured data for search engines; the payload is escaped in jsonLdString. */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(data) }} />
  );
}
