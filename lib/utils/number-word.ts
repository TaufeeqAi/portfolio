const WORDS = [
  "Zero",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
];

/** "Five" for 5, digits past ten. Capitalised: every caller starts a sentence with it. */
export function numberWord(count: number): string {
  return WORDS[count] ?? String(count);
}
