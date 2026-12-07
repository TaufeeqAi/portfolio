import { z } from "zod";
import { site } from "@/lib/site";
import type { Json } from "@/lib/supabase/database.types";

/**
 * Typed `site_settings`. The table stores JSON per key; every value is parsed
 * here and falls back to the code defaults field by field, so a bad or missing
 * setting can never break a public page.
 */

export const heroSchema = z.object({
  eyebrow: z.string().max(120),
  headline: z.string().min(1).max(200),
  lead: z.string().max(600),
  techLine: z.string().max(200),
  /** Optional understated line under the hero actions; empty hides it. */
  availability: z.string().max(200),
});

export const sectionsSchema = z.object({
  experience: z.boolean(),
  writing: z.boolean(),
  universe: z.boolean(),
});

/** Default description for search results and social cards. */
export const seoSchema = z.object({
  description: z.string().min(1).max(300),
});

/** The /contact page's heading and introduction. */
export const contactSchema = z.object({
  headline: z.string().min(1).max(120),
  intro: z.string().max(400),
});

export type HeroSettings = z.infer<typeof heroSchema>;
export type SectionSettings = z.infer<typeof sectionsSchema>;
export type SeoSettings = z.infer<typeof seoSchema>;
export type ContactSettings = z.infer<typeof contactSchema>;
export type SiteSettings = {
  hero: HeroSettings;
  sections: SectionSettings;
  seo: SeoSettings;
  contact: ContactSettings;
};

export const DEFAULT_SETTINGS: SiteSettings = {
  hero: {
    eyebrow: "AI Engineer / Agentic AI / Full-Stack AI",
    headline: "Building intelligent systems, agents, and real-time AI applications.",
    lead: "I build AI applications across agent orchestration, voice interfaces, retrieval systems, and backend infrastructure — connecting models, tools, data, and reliable application workflows.",
    techLine: "Python · LangGraph · FastAPI · Voice AI · RAG · MCP",
    availability: "",
  },
  // Hidden sections stay hidden unless a setting turns them on (decision D2).
  sections: { experience: false, writing: false, universe: false },
  seo: { description: site.description },
  contact: {
    headline: "Let's build something intelligent.",
    intro:
      "For roles, collaborations, or questions about a case study, reach me directly through any of these.",
  },
};

/** Keeps each valid field from `value` and the default for everything else. */
function mergeValid<T extends Record<string, unknown>>(
  schema: z.ZodObject,
  defaults: T,
  value: Json | undefined,
): T {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return defaults;
  const result: Record<string, unknown> = { ...defaults };
  for (const key of Object.keys(defaults)) {
    const field = schema.shape[key];
    const parsed = field?.safeParse(value[key]);
    if (parsed?.success) result[key] = parsed.data;
  }
  return result as T;
}

export function parseSiteSettings(rows: { key: string; value_json: Json }[]): SiteSettings {
  const byKey = new Map(rows.map((row) => [row.key, row.value_json]));
  return {
    hero: mergeValid(heroSchema, DEFAULT_SETTINGS.hero, byKey.get("hero")),
    sections: mergeValid(sectionsSchema, DEFAULT_SETTINGS.sections, byKey.get("sections")),
    seo: mergeValid(seoSchema, DEFAULT_SETTINGS.seo, byKey.get("seo")),
    contact: mergeValid(contactSchema, DEFAULT_SETTINGS.contact, byKey.get("contact")),
  };
}
