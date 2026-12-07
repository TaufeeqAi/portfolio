import { describe, expect, it } from "vitest";
import { firstParagraph, parseProse } from "@/lib/prose";

describe("parseProse", () => {
  it("splits paragraphs on blank lines and joins wrapped lines", () => {
    expect(parseProse("First line\ncontinues here.\n\nSecond paragraph.")).toEqual([
      { type: "paragraph", text: "First line continues here." },
      { type: "paragraph", text: "Second paragraph." },
    ]);
  });

  it("turns a block of dash or star lines into a list", () => {
    expect(parseProse("Intro.\n\n- one\n- two\n* three")).toEqual([
      { type: "paragraph", text: "Intro." },
      { type: "list", items: ["one", "two", "three"] },
    ]);
  });

  it("keeps a block with mixed lines as a paragraph", () => {
    expect(parseProse("- not\nreally a list")).toEqual([
      { type: "paragraph", text: "- not really a list" },
    ]);
  });

  it("normalises Windows line endings and blank-only lines", () => {
    expect(parseProse("A\r\n \r\nB")).toEqual([
      { type: "paragraph", text: "A" },
      { type: "paragraph", text: "B" },
    ]);
    expect(parseProse("   \n\n  ")).toEqual([]);
  });

  it("never produces markup: text stays text", () => {
    expect(parseProse("<script>alert(1)</script>")).toEqual([
      { type: "paragraph", text: "<script>alert(1)</script>" },
    ]);
  });

  it("returns the first paragraph for previews", () => {
    expect(firstParagraph("- a list first\n\nThen the intro.\n\nMore.")).toBe("Then the intro.");
    expect(firstParagraph("")).toBe("");
  });
});
