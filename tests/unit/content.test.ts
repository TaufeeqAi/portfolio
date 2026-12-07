import { describe, expect, it } from "vitest";
import { buildFocusGroups, toProfile, toProjectSummary } from "@/lib/content/mappers";
import { DEFAULT_SETTINGS, parseSiteSettings } from "@/lib/content/settings";
import { formatMonthRange, formatYearRange } from "@/lib/dates";
import type { FocusGroup, ProjectRef } from "@/lib/content/types";
import { focusIntro } from "@/components/content/technical-focus";
import { workIntro } from "@/components/home/selected-work";

const SUPABASE = "https://abc.supabase.co";

describe("parseSiteSettings", () => {
  it("keeps valid fields and falls back field by field", () => {
    const settings = parseSiteSettings([
      { key: "hero", value_json: { headline: "Custom headline", lead: 42 } },
      { key: "sections", value_json: { experience: true, universe: "yes" } },
    ]);
    expect(settings.hero.headline).toBe("Custom headline");
    expect(settings.hero.lead).toBe(DEFAULT_SETTINGS.hero.lead);
    expect(settings.sections).toEqual({ experience: true, writing: false, universe: false });
  });

  it("uses the defaults when settings are missing or malformed", () => {
    expect(parseSiteSettings([])).toEqual(DEFAULT_SETTINGS);
    expect(parseSiteSettings([{ key: "hero", value_json: ["not", "an", "object"] }])).toEqual(
      DEFAULT_SETTINGS,
    );
  });

  it("keeps hidden sections hidden by default (decision D2)", () => {
    expect(DEFAULT_SETTINGS.sections.experience).toBe(false);
  });
});

describe("row mappers", () => {
  const row = {
    id: "p1",
    slug: "emma",
    title: "EMMA",
    category: "Voice AI",
    tagline: "Tagline",
    summary: "Summary",
    featured: false,
    sort_order: 2,
    tech_stack: ["Python"],
    tags: ["LangGraph"],
    capability_groups: ["voice", "not-a-group"],
    cover_path: "emma/cover.webp",
    cover_alt: "EMMA dashboard",
    repo_url: "https://github.com/TaufeeqAi/Emma",
    demo_url: null,
    evidence_point: null,
    published_at: "2026-12-07T00:00:00Z",
  };

  it("maps a project row, resolving the cover and dropping unknown capabilities", () => {
    const project = toProjectSummary(row, SUPABASE);
    expect(project.capabilityGroups).toEqual(["voice"]);
    expect(project.cover).toEqual({
      src: `${SUPABASE}/storage/v1/object/public/project-media/emma/cover.webp`,
      alt: "EMMA dashboard",
      width: null,
      height: null,
    });
    expect(project.sortOrder).toBe(2);
  });

  it("never shows a cover without alt text", () => {
    expect(toProjectSummary({ ...row, cover_alt: null }, SUPABASE).cover).toBeNull();
  });

  it("resolves the résumé PDF from site assets", () => {
    const profile = toProfile(
      {
        name: "Taufeeq Ahmad",
        headline: "AI Engineer",
        summary: "",
        bio: "",
        interests: [],
        location: null,
        contact_email: null,
        avatar_path: null,
        avatar_alt: null,
        resume_path: "resume/taufeeq-ahmad.pdf",
      },
      SUPABASE,
    );
    expect(profile.resumeUrl).toBe(
      `${SUPABASE}/storage/v1/object/public/site-assets/resume/taufeeq-ahmad.pdf`,
    );
    expect(profile.avatar).toBeNull();
  });
});

describe("buildFocusGroups", () => {
  const categories = [
    { id: "c1", slug: "agents", name: "Agents", description: "" },
    { id: "c2", slug: "empty", name: "Empty", description: "" },
  ];
  const skills = [
    { id: "s1", category_id: "c1", name: "LangGraph", context: "" },
    { id: "s2", category_id: "c1", name: "Agno", context: "" },
  ];
  const projects = [
    { id: "p-iris", slug: "iris", title: "Iris", sortOrder: 4 },
    { id: "p-emma", slug: "emma", title: "EMMA", sortOrder: 2 },
  ];

  it("links each tool to published case studies in curated order and drops empty groups", () => {
    const groups = buildFocusGroups(
      categories,
      skills,
      [
        { project_id: "p-iris", skill_id: "s1" },
        { project_id: "p-emma", skill_id: "s1" },
        { project_id: "p-draft", skill_id: "s2" },
      ],
      projects,
    );
    expect(groups).toHaveLength(1);
    expect(groups[0]!.tools).toEqual([
      {
        name: "LangGraph",
        context: "",
        projects: [
          { slug: "emma", title: "EMMA" },
          { slug: "iris", title: "Iris" },
        ],
      },
      // The draft project's link is dropped, the tool stays.
      { name: "Agno", context: "", projects: [] },
    ]);
  });
});

describe("date labels", () => {
  it("formats stored dates without reading the clock", () => {
    expect(formatYearRange("2019-07-01", "2023-06-30")).toBe("2019–2023");
    expect(formatYearRange("2024-01-01", null, true)).toBe("2024–present");
    expect(formatYearRange(null, null)).toBe("");
    expect(formatMonthRange("2019-07-01", "2023-06-30")).toBe("Jul 2019 – Jun 2023");
    expect(formatMonthRange("2024-01-15", null, true)).toBe("Jan 2024 – present");
  });
});

describe("workIntro", () => {
  it("matches the number of published systems", () => {
    expect(workIntro(5)).toBe("Five systems. Different problems. One systems-oriented approach.");
    expect(workIntro(1)).toMatch(/^One system/);
    expect(workIntro(14)).toMatch(/^14 systems/);
  });
});

describe("focusIntro", () => {
  const group = (slug: string, projects: ProjectRef[] = []): FocusGroup => ({
    slug,
    name: slug,
    description: "",
    tools: [{ name: "Tool", context: "", projects }],
  });

  it("counts the areas and mentions case studies only when a tool links to one", () => {
    const linked = group("a", [{ slug: "emma", title: "EMMA" }]);
    expect(focusIntro([linked, group("b"), group("c"), group("d")])).toBe(
      "Four areas I work in, and the case studies where each tool is used.",
    );
    // Nothing published yet: every tool shows "—", so no case studies are promised.
    expect(focusIntro([group("a"), group("b")])).toBe("Two areas I work in.");
    expect(focusIntro([group("a")])).toBe("One area I work in.");
  });
});
