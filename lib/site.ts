/**
 * Static site identity used before the Supabase-backed `profile` and
 * `site_settings` tables exist (Phase 4). Values must stay consistent with
 * docs/product-brief.md and the résumé.
 */
export const site = {
  name: "Taufeeq Ahmad",
  role: "AI Engineer · Agentic AI · Full-Stack AI Developer",
  description:
    "I build complete AI systems — voice pipelines, retrieval, multi-agent orchestration, and the infrastructure around them.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  links: {
    github: "https://github.com/TaufeeqAi",
    // TODO(owner): confirm LinkedIn handle spelling before launch.
    linkedin: "https://www.linkedin.com/in/taufeeq-ahmed",
  },
  nav: [
    { href: "/projects", label: "Work" },
    { href: "/about", label: "About" },
    { href: "/contact", label: "Contact" },
  ],
} as const;
