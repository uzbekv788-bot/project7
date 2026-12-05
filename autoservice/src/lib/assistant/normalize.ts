/** Lowercase, ё→е, no punctuation, single spaces — the form questions are compared in */
export function normalizeQuestion(input: string): string {
  return input
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^\p{L}\p{N}\s-]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 500);
}
