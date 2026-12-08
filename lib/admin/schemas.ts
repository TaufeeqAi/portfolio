import { z } from "zod";
import { CAPABILITY_GROUPS } from "@/lib/content/types";
import { SLUG_PATTERN } from "./slug";

/**
 * Validation for every admin form. Field names match the database columns, so a
 * parsed value can be written as is. Limits mirror the table constraints
 * (supabase/migrations/…_content_schema.sql); the database still enforces them.
 */

// ---------------------------------------------------------------------------
// FormData helpers
// ---------------------------------------------------------------------------

/** A text field's value ("" when missing or when a file was sent instead). */
export function formText(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

/** A checkbox: present means on. */
export function formFlag(form: FormData, name: string): boolean {
  const value = form.get(name);
  return value === "on" || value === "true";
}

/** Repeated fields (list editors): trimmed, blanks dropped, duplicates removed ignoring case. */
export function formList(form: FormData, name: string): string[] {
  return uniqueItems(form.getAll(name).filter((value) => typeof value === "string"));
}

/** A textarea holding one item per line. */
export function formLines(form: FormData, name: string): string[] {
  return uniqueItems(formText(form, name).split(/\r?\n/));
}

function uniqueItems(values: string[]): string[] {
  const seen = new Set<string>();
  const items: string[] = [];
  for (const value of values) {
    const item = value.trim();
    const key = item.toLowerCase();
    if (item === "" || seen.has(key)) continue;
    seen.add(key);
    items.push(item);
  }
  return items;
}

/** First message per field, for inline errors. */
export function fieldErrorsOf(error: z.ZodError): Partial<Record<string, string[]>> {
  const errors: Partial<Record<string, string[]>> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? String(issue.path[0]) : "form";
    (errors[key] ??= []).push(issue.message);
  }
  return errors;
}

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------

const text = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`);
const requiredText = (max: number, what: string) => text(max).min(1, `Enter ${what}.`);
const nullableText = (max: number) => text(max).transform((value) => value || null);

export function isHttpsUrl(value: string): boolean {
  if (!/^https:\/\/\S+$/.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.includes(".");
  } catch {
    return false;
  }
}

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const optionalHttpsUrl = text(500)
  .refine(
    (value) => value === "" || isHttpsUrl(value),
    "Use a full address starting with https://.",
  )
  .transform((value) => value || null);

const list = (maxItems: number, maxLength: number, what: string) =>
  z
    .array(text(maxLength).min(1))
    .max(maxItems, `Add at most ${maxItems} ${what}.`)
    .refine(
      (items) => items.every((item) => item.length <= maxLength),
      `Keep each item under ${maxLength} characters.`,
    );

function isRealDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number) as [number, number, number];
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    year >= 1950 &&
    year <= 2100 &&
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

const requiredDate = (what: string) =>
  z.string().trim().min(1, `Enter ${what}.`).refine(isRealDate, "Enter a real date.");

const optionalDate = z
  .string()
  .trim()
  .refine((value) => value === "" || isRealDate(value), "Enter a real date.")
  .transform((value) => value || null);

const slug = (maxLength: number) =>
  z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Enter a slug.")
    .max(maxLength, `Keep the slug under ${maxLength} characters.`)
    .regex(SLUG_PATTERN, "Use lowercase letters, numbers and single hyphens.");

export const idSchema = z.uuid();

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

export const PROJECT_STATUSES = ["draft", "published", "archived"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const newProjectSchema = z.object({
  title: requiredText(120, "a title"),
  slug: z.string().trim().toLowerCase().max(80),
});

export const projectSchema = z.object({
  title: requiredText(120, "a title"),
  slug: slug(80),
  category: text(40),
  tagline: text(200),
  summary: text(2000),
  ownership: text(500),
  problem: text(20000),
  goals: text(20000),
  architecture: text(20000),
  workflow: text(20000),
  decisions: text(20000),
  evaluation: text(20000),
  limitations: text(20000),
  next_steps: text(20000),
  lessons: text(20000),
  tech_stack: list(30, 60, "technologies"),
  tags: list(12, 40, "tags"),
  capability_groups: z.array(z.enum(CAPABILITY_GROUPS)),
  featured: z.boolean(),
  repo_url: optionalHttpsUrl,
  demo_url: optionalHttpsUrl,
  video_url: optionalHttpsUrl,
  evidence_point: nullableText(300),
});

export type ProjectInput = z.infer<typeof projectSchema>;

export function readProjectForm(form: FormData) {
  return projectSchema.safeParse({
    title: formText(form, "title"),
    slug: formText(form, "slug"),
    category: formText(form, "category"),
    tagline: formText(form, "tagline"),
    summary: formText(form, "summary"),
    ownership: formText(form, "ownership"),
    problem: formText(form, "problem"),
    goals: formText(form, "goals"),
    architecture: formText(form, "architecture"),
    workflow: formText(form, "workflow"),
    decisions: formText(form, "decisions"),
    evaluation: formText(form, "evaluation"),
    limitations: formText(form, "limitations"),
    next_steps: formText(form, "next_steps"),
    lessons: formText(form, "lessons"),
    tech_stack: formList(form, "tech_stack"),
    tags: formList(form, "tags"),
    capability_groups: formList(form, "capability_groups"),
    featured: formFlag(form, "featured"),
    repo_url: formText(form, "repo_url"),
    demo_url: formText(form, "demo_url"),
    video_url: formText(form, "video_url"),
    evidence_point: formText(form, "evidence_point"),
  });
}

export const MEDIA_TYPES = ["image", "diagram"] as const;

export const mediaDetailsSchema = z.object({
  alt_text: requiredText(300, "alt text that describes the image"),
  caption: text(500),
  media_type: z.enum(MEDIA_TYPES),
});

export const altTextSchema = requiredText(300, "alt text that describes the image");

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

export const profileSchema = z.object({
  name: requiredText(120, "your name"),
  headline: requiredText(200, "a headline"),
  summary: text(2000),
  bio: text(5000),
  location: nullableText(120),
  contact_email: text(254)
    .refine((value) => value === "" || EMAIL_PATTERN.test(value), "Enter a valid email address.")
    .transform((value) => value || null),
  interests: list(12, 120, "interests"),
});

export function readProfileForm(form: FormData) {
  return profileSchema.safeParse({
    name: formText(form, "name"),
    headline: formText(form, "headline"),
    summary: formText(form, "summary"),
    bio: formText(form, "bio"),
    location: formText(form, "location"),
    contact_email: formText(form, "contact_email"),
    interests: formList(form, "interests"),
  });
}

// ---------------------------------------------------------------------------
// Experience and education
// ---------------------------------------------------------------------------

export const EMPLOYMENT_TYPES = [
  "employment",
  "internship",
  "contract",
  "freelance",
  "volunteer",
  "other",
] as const;

export const experienceSchema = z
  .object({
    organization: requiredText(160, "the organisation"),
    role_title: requiredText(160, "the role title"),
    employment_type: z.enum(EMPLOYMENT_TYPES, "Choose a type."),
    location: nullableText(120),
    start_date: requiredDate("the start date"),
    end_date: optionalDate,
    is_current: z.boolean(),
    description: text(5000),
    achievements: list(12, 300, "achievements"),
    technologies: list(30, 60, "technologies"),
    status: z.enum(PROJECT_STATUSES),
  })
  .superRefine((value, context) => {
    if (value.is_current) return;
    if (!value.end_date) {
      context.addIssue({
        code: "custom",
        path: ["end_date"],
        message: "Enter an end date, or mark this as your current role.",
      });
    } else if (value.end_date < value.start_date) {
      context.addIssue({
        code: "custom",
        path: ["end_date"],
        message: "The end date can't be before the start date.",
      });
    }
  })
  // A current role has no end date (the database requires that pairing).
  .transform((value) => (value.is_current ? { ...value, end_date: null } : value));

export function readExperienceForm(form: FormData) {
  return experienceSchema.safeParse({
    organization: formText(form, "organization"),
    role_title: formText(form, "role_title"),
    employment_type: formText(form, "employment_type"),
    location: formText(form, "location"),
    start_date: formText(form, "start_date"),
    end_date: formText(form, "end_date"),
    is_current: formFlag(form, "is_current"),
    description: formText(form, "description"),
    achievements: formLines(form, "achievements"),
    technologies: formList(form, "technologies"),
    status: formText(form, "status"),
  });
}

export const educationSchema = z
  .object({
    institution: requiredText(200, "the institution"),
    qualification: requiredText(200, "the qualification"),
    field: nullableText(200),
    location: nullableText(120),
    start_date: optionalDate,
    end_date: optionalDate,
    details: text(2000),
    is_visible: z.boolean(),
  })
  .superRefine((value, context) => {
    if (value.start_date && value.end_date && value.end_date < value.start_date) {
      context.addIssue({
        code: "custom",
        path: ["end_date"],
        message: "The end date can't be before the start date.",
      });
    }
  });

export function readEducationForm(form: FormData) {
  return educationSchema.safeParse({
    institution: formText(form, "institution"),
    qualification: formText(form, "qualification"),
    field: formText(form, "field"),
    location: formText(form, "location"),
    start_date: formText(form, "start_date"),
    end_date: formText(form, "end_date"),
    details: formText(form, "details"),
    is_visible: formFlag(form, "is_visible"),
  });
}

// ---------------------------------------------------------------------------
// Skills and social links
// ---------------------------------------------------------------------------

export const skillCategorySchema = z.object({
  name: requiredText(80, "a name"),
  slug: slug(40),
  description: text(500),
  is_visible: z.boolean(),
});

export const skillSchema = z.object({
  name: requiredText(80, "the tool or skill"),
  context: text(300),
  is_visible: z.boolean(),
});

export const SOCIAL_ICONS = ["github", "linkedin", "email", "x", "website", "other"] as const;

export function isLinkUrl(value: string): boolean {
  if (value.startsWith("mailto:")) return EMAIL_PATTERN.test(value.slice("mailto:".length));
  return isHttpsUrl(value);
}

export const socialLinkSchema = z.object({
  label: requiredText(60, "a label"),
  url: requiredText(500, "the address").refine(
    isLinkUrl,
    "Use a full https:// address, or mailto: followed by an email address.",
  ),
  icon_key: z.enum(SOCIAL_ICONS, "Choose an icon."),
  is_visible: z.boolean(),
});

// ---------------------------------------------------------------------------
// Site settings (shapes match lib/content/settings.ts)
// ---------------------------------------------------------------------------

export const heroFormSchema = z.object({
  eyebrow: text(120),
  headline: requiredText(200, "a headline"),
  lead: text(600),
  techLine: text(200),
  availability: text(200),
});

export const seoFormSchema = z.object({
  description: requiredText(300, "a description"),
});

export const contactFormSchema = z.object({
  headline: requiredText(120, "a heading"),
  intro: text(400),
});
