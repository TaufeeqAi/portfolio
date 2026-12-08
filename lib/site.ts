import { resolveSiteUrl } from "./site-url";

/**
 * Static site identity: used for metadata, the wordmark and fallbacks. Editable
 * content (bio, links, projects, hero copy) lives in Supabase and is read through
 * lib/content/queries.ts.
 */
export const site = {
  name: "Taufeeq Ahmad",
  role: "AI Engineer · Agentic AI · Full-Stack AI Developer",
  description:
    "I build complete AI systems — voice pipelines, retrieval, multi-agent orchestration, and the infrastructure around them.",
  /** The origin this build is served from (lib/site-url.ts). */
  url: resolveSiteUrl(),
  /** Primary navigation (decision D1). Résumé is a separate header action. */
  nav: [
    { href: "/projects", label: "Work" },
    { href: "/about", label: "About" },
    { href: "/contact", label: "Contact" },
  ],
} as const;
