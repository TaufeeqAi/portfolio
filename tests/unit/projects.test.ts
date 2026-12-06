import { describe, expect, it } from "vitest";
import { getProject, projects } from "@/lib/content/projects";

describe("project seed", () => {
  it("has five flagships with unique URL-safe slugs (decision D8)", () => {
    expect(projects).toHaveLength(5);
    const slugs = projects.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  });

  it("publishes no percentage or latency metrics (decision D9)", () => {
    for (const p of projects) expect(p.tagline).not.toMatch(/\d+\s*(%|ms\b)/);
  });

  it("looks up projects by slug", () => {
    expect(getProject("emma")?.title).toBe("EMMA");
    expect(getProject("missing")).toBeUndefined();
  });
});

describe("isKnownProjectSlug", () => {
  it("accepts seeded slugs and rejects others", async () => {
    const { isKnownProjectSlug } = await import("@/lib/content/projects");
    expect(isKnownProjectSlug("iris")).toBe(true);
    expect(isKnownProjectSlug("nope")).toBe(false);
  });
});
