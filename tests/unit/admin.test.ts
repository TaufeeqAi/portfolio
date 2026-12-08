import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { missingRequired, publishChecklist, type ChecklistInput } from "@/lib/admin/checklist";
import { describeDatabaseError } from "@/lib/admin/result";
import {
  educationSchema,
  experienceSchema,
  fieldErrorsOf,
  formList,
  formLines,
  isHttpsUrl,
  projectSchema,
  readExperienceForm,
  socialLinkSchema,
} from "@/lib/admin/schemas";
import { slugify, uniqueSlug } from "@/lib/admin/slug";
import { isAttachablePath, objectName, uploadProblem } from "@/lib/admin/uploads";
import { buildNavItems, isExperienceShown } from "@/lib/content/navigation";
import { DEFAULT_SETTINGS, parseSiteSettings } from "@/lib/content/settings";

describe("slugs", () => {
  it("makes URL slugs from titles", () => {
    expect(slugify("Multi-Agentic PDF RAG")).toBe("multi-agentic-pdf-rag");
    expect(slugify("  Café & Résumé — v2!  ")).toBe("cafe-and-resume-v2");
    expect(slugify("---")).toBe("");
  });

  it("never ends a shortened slug with a hyphen", () => {
    expect(slugify("voice agent pipeline", 6)).toBe("voice");
  });

  it("adds the first free number when a slug is taken", () => {
    expect(uniqueSlug("emma", [])).toBe("emma");
    expect(uniqueSlug("emma", ["emma", "emma-2"])).toBe("emma-3");
    expect(uniqueSlug("", [])).toBe("untitled");
    const long = "a".repeat(80);
    const next = uniqueSlug(long, [long]);
    expect(next).toHaveLength(80);
    expect(next.endsWith("-2")).toBe(true);
  });
});

const COMPLETE: ChecklistInput = {
  category: "Voice AI",
  tagline: "A tagline.",
  summary: "A summary.",
  ownership: "Solo project",
  problem: "A problem.",
  architecture: "An architecture.",
  evaluation: "Not formally evaluated yet.",
  limitations: "Some limits.",
  tech_stack: ["Python"],
  capability_groups: [],
  cover_path: null,
  cover_alt: null,
  repo_url: null,
  demo_url: null,
};

describe("publish checklist", () => {
  it("requires exactly the fields the database's publishable rule checks", () => {
    const migration = readFileSync("supabase/migrations/20261207120000_content_schema.sql", "utf8");
    const rule = /constraint projects_publishable check \(([\s\S]*?)\n\s*\)\n\);/.exec(migration);
    expect(rule).not.toBeNull();
    const checked = [...rule![1]!.matchAll(/(?:char_length|cardinality)\((\w+)\)/g)]
      .map((match) => match[1])
      .sort();
    const required = publishChecklist(COMPLETE)
      .filter((item) => item.required)
      .map((item) => item.key)
      .sort();
    expect(required).toEqual(checked);
  });

  it("lets a complete project publish and names what's missing otherwise", () => {
    expect(missingRequired(publishChecklist(COMPLETE))).toEqual([]);
    const missing = missingRequired(
      publishChecklist({ ...COMPLETE, tagline: "   ", tech_stack: [] }),
    ).map((item) => item.key);
    expect(missing).toEqual(["tagline", "tech_stack"]);
  });

  it("recommends a cover, a capability group and a link without requiring them", () => {
    const optional = publishChecklist(COMPLETE).filter((item) => !item.required);
    expect(optional.map((item) => [item.key, item.done])).toEqual([
      ["cover", false],
      ["capability_groups", false],
      ["links", false],
    ]);
  });
});

function form(entries: [string, string][]): FormData {
  const data = new FormData();
  for (const [name, value] of entries) data.append(name, value);
  return data;
}

const ROLE = {
  organization: "Acme",
  role_title: "AI Engineer",
  employment_type: "employment",
  location: "",
  start_date: "2024-01-15",
  end_date: "",
  is_current: false,
  description: "",
  achievements: [],
  technologies: [],
  status: "draft",
};

describe("form validation", () => {
  it("reads repeated and multi-line fields without blanks or duplicates", () => {
    const data = form([
      ["tags", " RAG "],
      ["tags", "rag"],
      ["tags", ""],
      ["tags", "MCP"],
      ["achievements", "Shipped it\r\n\r\n  Measured it  \nshipped it"],
    ]);
    expect(formList(data, "tags")).toEqual(["RAG", "MCP"]);
    expect(formLines(data, "achievements")).toEqual(["Shipped it", "Measured it"]);
  });

  it("clears the end date of a current role, as the database requires", () => {
    const parsed = experienceSchema.parse({ ...ROLE, is_current: true, end_date: "2025-01-01" });
    expect(parsed.end_date).toBeNull();
  });

  it("asks for a real, consistent end date on a past role", () => {
    const missing = experienceSchema.safeParse(ROLE);
    expect(missing.success).toBe(false);
    expect(fieldErrorsOf(missing.error!).end_date).toEqual([
      "Enter an end date, or mark this as your current role.",
    ]);

    const backwards = experienceSchema.safeParse({ ...ROLE, end_date: "2023-12-31" });
    expect(fieldErrorsOf(backwards.error!).end_date).toEqual([
      "The end date can't be before the start date.",
    ]);

    const impossible = experienceSchema.safeParse({ ...ROLE, end_date: "2024-02-30" });
    expect(fieldErrorsOf(impossible.error!).end_date).toEqual(["Enter a real date."]);
  });

  it("reads the experience form, ticked checkbox included", () => {
    const parsed = readExperienceForm(
      form([
        ["organization", "Acme"],
        ["role_title", "AI Engineer"],
        ["employment_type", "contract"],
        ["start_date", "2024-01-15"],
        ["is_current", "on"],
        ["achievements", "One\nTwo"],
        ["technologies", "Python"],
        ["status", "published"],
      ]),
    );
    expect(parsed.success).toBe(true);
    expect(parsed.data).toMatchObject({
      is_current: true,
      end_date: null,
      location: null,
      achievements: ["One", "Two"],
      status: "published",
    });
  });

  it("allows education without dates but not with reversed ones", () => {
    const base = {
      institution: "Uni",
      qualification: "BSc",
      field: "",
      location: "",
      start_date: "",
      end_date: "",
      details: "",
      is_visible: true,
    };
    expect(educationSchema.parse(base)).toMatchObject({ start_date: null, end_date: null });
    const reversed = educationSchema.safeParse({
      ...base,
      start_date: "2022-09-01",
      end_date: "2021-06-30",
    });
    expect(reversed.success).toBe(false);
  });

  it("accepts only https links (and mailto: for social links)", () => {
    expect(isHttpsUrl("https://github.com/someone")).toBe(true);
    expect(isHttpsUrl("http://github.com/someone")).toBe(false);
    expect(isHttpsUrl("https://localhost")).toBe(false);
    expect(isHttpsUrl("javascript:alert(1)")).toBe(false);

    const link = { label: "Email", icon_key: "email", is_visible: true };
    expect(socialLinkSchema.safeParse({ ...link, url: "mailto:me@example.com" }).success).toBe(
      true,
    );
    expect(socialLinkSchema.safeParse({ ...link, url: "mailto:not-an-email" }).success).toBe(false);
    expect(socialLinkSchema.safeParse({ ...link, url: "ftp://example.com" }).success).toBe(false);
  });

  it("stores empty optional project links as null and checks the slug format", () => {
    const project = projectSchema.safeParse({
      ...COMPLETE,
      title: "Emma",
      slug: "Not A Slug",
      goals: "",
      workflow: "",
      decisions: "",
      next_steps: "",
      lessons: "",
      tags: [],
      featured: false,
      repo_url: "",
      demo_url: "http://insecure.example.com",
      video_url: "",
      evidence_point: "",
    });
    expect(project.success).toBe(false);
    const errors = fieldErrorsOf(project.error!);
    expect(Object.keys(errors).sort()).toEqual(["demo_url", "slug"]);

    const fixed = projectSchema.parse({
      ...COMPLETE,
      title: "Emma",
      slug: "emma",
      goals: "",
      workflow: "",
      decisions: "",
      next_steps: "",
      lessons: "",
      tags: [],
      featured: false,
      repo_url: "",
      demo_url: "",
      video_url: "",
      evidence_point: "",
    });
    expect(fixed).toMatchObject({ repo_url: null, demo_url: null, evidence_point: null });
  });
});

describe("uploads", () => {
  it("accepts raster images and PDFs by kind, within the size limits", () => {
    expect(uploadProblem("cover", "image/png", 1024)).toBeNull();
    expect(uploadProblem("cover", "image/svg+xml", 1024)).toMatch(/SVG isn't accepted/);
    expect(uploadProblem("resume", "image/png", 1024)).toBe("Upload the résumé as a PDF.");
    expect(uploadProblem("avatar", "image/jpeg", 6 * 1024 * 1024)).toMatch(/limit for a photo/);
    expect(uploadProblem("media", "image/webp", 0)).toBe("That file is empty.");
  });

  it("names stored files safely, whatever the original name", () => {
    expect(objectName("media", "EMMA Architecture (v2).PNG", "image/png", "3f9a2c1b7d")).toBe(
      "media-emma-architecture-v2-3f9a2c1b7d.png",
    );
    expect(objectName("resume", "../../etc/passwd.pdf", "application/pdf", "AB12")).toBe(
      "resume-etc-passwd-ab12.pdf",
    );
    expect(objectName("cover", "飞机.png", "image/png", "x1")).toBe("cover-x1.png");
  });

  it("attaches only flat names the CMS could have made for that kind", () => {
    expect(isAttachablePath("cover", "cover-emma-3f9a2c1b7d.png")).toBe(true);
    expect(isAttachablePath("resume", "resume-cv-ab12.pdf")).toBe(true);
    expect(isAttachablePath("resume", "cover-emma-3f9a2c1b7d.png")).toBe(false);
    expect(isAttachablePath("cover", "resume-cv-ab12.pdf")).toBe(false);
    expect(isAttachablePath("cover", "e2e/nested.png")).toBe(false);
    expect(isAttachablePath("cover", "../escape.png")).toBe(false);
    expect(isAttachablePath("cover", "Cover.PNG")).toBe(false);
  });
});

describe("database errors", () => {
  it("turns constraint codes into messages the owner can act on", () => {
    expect(
      describeDatabaseError({ code: "23505", message: 'violates "projects_slug_key" (slug)' }),
    ).toEqual({
      ok: false,
      message: "Check the highlighted fields.",
      fieldErrors: { slug: ["Another entry already uses this slug."] },
    });
    expect(describeDatabaseError({ code: "42501" }).message).toMatch(/Sign in again/);
    // Raw database text never reaches the UI.
    expect(describeDatabaseError({ code: "XX000", message: "relation secret" }).message).toBe(
      "The change couldn't be saved. Try again in a moment.",
    );
  });
});

describe("settings and navigation", () => {
  it("reads the search description and contact text, falling back per field", () => {
    const settings = parseSiteSettings([
      { key: "seo", value_json: { description: "" } },
      { key: "contact", value_json: { headline: "Say hello.", intro: 7 } },
    ]);
    expect(settings.seo).toEqual(DEFAULT_SETTINGS.seo);
    expect(settings.contact).toEqual({
      headline: "Say hello.",
      intro: DEFAULT_SETTINGS.contact.intro,
    });
  });

  it("links Experience only while it's switched on and has a published role", () => {
    expect(buildNavItems(false).map((item) => item.label)).toEqual(["Work", "About", "Contact"]);
    expect(buildNavItems(true).map((item) => item.href)).toEqual([
      "/projects",
      "/experience",
      "/about",
      "/contact",
    ]);
    expect(isExperienceShown(true, 1)).toBe(true);
    expect(isExperienceShown(true, 0)).toBe(false);
    expect(isExperienceShown(false, 3)).toBe(false);
  });
});
