import type { Character } from "../../src/lib/characters";

/** What a source module returns: partial character + optional match key (used when the English name is unknown). */
export type Scraped = Partial<Character> & { key?: string };
export type FetchHtml = (url: string) => Promise<string>;

export const PROFILE_MAX = 300;

/** Short blurb only: never copy whole articles. */
export function shorten(text: string | undefined, max = PROFILE_MAX): string | undefined {
  if (!text) return undefined;
  const t = text.replace(/\s+/g, " ").trim();
  if (!t) return undefined;
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const sp = cut.lastIndexOf(" ");
  return `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,;:.-]+$/, "")}…`;
}
