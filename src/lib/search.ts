/**
 * Fold text for forgiving search: lower-case, strip Vietnamese/Latin diacritics
 * (including đ, which NFKD does not decompose) and collapse whitespace.
 * "Đặc Biệt" -> "dac biet", so typing without accents still matches.
 */
export function foldSearchText(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

/** True when every word of the query appears in the folded haystack. Empty query matches all. */
export function matchesSearch(query: string, ...haystacks: (string | undefined | null)[]): boolean {
  const q = foldSearchText(query);
  if (!q) return true;
  const hay = foldSearchText(haystacks.filter(Boolean).join(" "));
  return q.split(" ").every((word) => hay.includes(word));
}
