/**
 * Wraps a stage label onto at most `maxLines` lines of `perLine` characters,
 * for the static diagram's monospace labels. Breaks between words and after
 * hyphens ("Tenant-" / "isolated"); whatever still doesn't fit ends in an
 * ellipsis. The side panel always shows the full name.
 */
export function wrapLabel(text: string, perLine: number, maxLines: number): string[] {
  const words = text.split(/\s+|(?<=-)(?=\S)/).filter(Boolean);
  const lines: string[][] = [];
  for (const word of words) {
    const line = lines.at(-1);
    if (line && joinWords([...line, word]).length <= perLine) line.push(word);
    else lines.push([word]);
  }
  const kept = lines.slice(0, maxLines);
  if (lines.length > maxLines) kept[maxLines - 1] = lines.slice(maxLines - 1).flat();
  return kept.map((line) => {
    const joined = joinWords(line);
    return joined.length > perLine ? `${joined.slice(0, perLine - 1).trimEnd()}…` : joined;
  });
}

/** Words back into text: a space between words, none after a hyphen. */
function joinWords(words: string[]): string {
  return words.reduce(
    (line, word) => (line === "" ? word : line.endsWith("-") ? line + word : `${line} ${word}`),
    "",
  );
}
