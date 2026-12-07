import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guards the published wording in supabase/seed.sql against the decisions in
 * the claims ledger: no performance or quality metrics (D9) and no framing the
 * audit rejected. Test counts the ledger allows are fine.
 */
const seed = readFileSync(join(process.cwd(), "supabase", "seed.sql"), "utf8");
// Only the inserted text matters, not the SQL comments explaining the rules.
const content = seed
  .split("\n")
  .filter((line) => !line.trimStart().startsWith("--"))
  .join("\n");

describe("seed content (claims ledger)", () => {
  it("publishes no percentages or latency figures (D9)", () => {
    expect(content).not.toMatch(/\d\s*%/);
    expect(content).not.toMatch(/\d+\s*(ms|milliseconds|seconds)\b/i);
    expect(content).not.toMatch(/uptime|p\d{2}\b/i);
  });

  it("avoids framing the audit rejected", () => {
    expect(content).not.toMatch(/production[- ]grade|enterprise|NHS[- ]deployed|\bdeployed for\b/i);
  });

  it("does not quote unrecorded EMMA test results (emma-07, emma-08)", () => {
    expect(content).not.toMatch(/\b(50|42|47)\s*(\/\s*\d+\s*)?(voice|safety)?[- ]?tests?\b/i);
  });

  it("does not put a personal email address in public seed data", () => {
    expect(content).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
  });
});
