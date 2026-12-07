/**
 * Case-study text is stored as plain text, never HTML, so it can't inject
 * markup. This parser turns it into blocks React renders safely:
 *   - blank lines separate blocks
 *   - a block whose lines all start with "- " (or "* ") becomes a bullet list
 *   - anything else is a paragraph; single line breaks inside it are kept as spaces
 */

export type ProseBlock = { type: "paragraph"; text: string } | { type: "list"; items: string[] };

const BULLET = /^\s*[-*]\s+/;

export function parseProse(input: string): ProseBlock[] {
  const blocks: ProseBlock[] = [];
  const chunks = input
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);

  for (const chunk of chunks) {
    const lines = chunk.split("\n").filter((line) => line.trim() !== "");
    if (lines.every((line) => BULLET.test(line))) {
      blocks.push({ type: "list", items: lines.map((line) => line.replace(BULLET, "").trim()) });
    } else {
      blocks.push({
        type: "paragraph",
        text: lines
          .map((line) => line.trim())
          .join(" ")
          .replace(/\s+/g, " "),
      });
    }
  }
  return blocks;
}

/** First paragraph of a prose field, for previews and meta descriptions. */
export function firstParagraph(input: string): string {
  const first = parseProse(input).find((block) => block.type === "paragraph");
  return first?.type === "paragraph" ? first.text : "";
}
