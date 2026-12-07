import { compare } from "bcryptjs";
import { describe, expect, it } from "vitest";
import { applyKeys, hashPassword, passwordProblem } from "../../scripts/lib/password.mts";

describe("passwordProblem", () => {
  const good = "correct-horse-battery";

  it("accepts a long password typed the same way twice", () => {
    expect(passwordProblem(good, good)).toBeNull();
  });

  it("rejects a mismatch, edge spaces, and passwords too short or too long for bcrypt", () => {
    expect(passwordProblem(good, `${good}!`)).toMatch(/don't match/);
    expect(passwordProblem(` ${good}`, ` ${good}`)).toMatch(/spaces/);
    expect(passwordProblem("short-pass1", "short-pass1")).toMatch(/at least 12/);
    const wide = "é".repeat(37); // 37 characters but 74 bytes
    expect(passwordProblem(wide, wide)).toMatch(/at most 72 bytes/);
  });
});

describe("applyKeys (the hidden prompt)", () => {
  it("finishes on Enter, edits with Backspace, and ignores arrow keys", () => {
    expect(applyKeys("", "abc\r")).toEqual({ value: "abc", done: true, cancelled: false });
    expect(applyKeys("", "ab\bc")).toEqual({ value: "ac", done: false, cancelled: false });
    expect(applyKeys("ab", "\u001b[D")).toEqual({ value: "ab", done: false, cancelled: false });
  });

  it("removes a whole character on Backspace and cancels on Ctrl+C", () => {
    expect(applyKeys("é😀", "\u007f").value).toBe("é");
    expect(applyKeys("secret", "\u0003")).toMatchObject({ done: true, cancelled: true });
  });
});

describe("hashPassword", () => {
  it("produces a bcrypt hash in the format Supabase Auth verifies", async () => {
    const hashed = await hashPassword("correct-horse-battery");
    expect(hashed).toMatch(/^\$2[aby]\$10\$/);
    await expect(compare("correct-horse-battery", hashed)).resolves.toBe(true);
    await expect(compare("correct-horse-battery!", hashed)).resolves.toBe(false);
  });
});
