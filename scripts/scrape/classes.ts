import * as cheerio from "cheerio";
import { normalizeName, type Character, type ClassGroup } from "../../src/lib/characters";
import type { FetchHtml } from "./types";
import { TOOLS_BASE } from "./tools";

export const TOOLS_CLASS_URL = `${TOOLS_BASE}/characters/attributes/room/class`;

/** Members are returned as ウマ娘.攻略.tools keys (e.g. "specialweek"); use applyClasses to turn them into slugs. */
export async function scrapeClasses(fetchHtml: FetchHtml): Promise<ClassGroup[]> {
  try {
    const $ = cheerio.load(await fetchHtml(TOOLS_CLASS_URL));
    const groups: ClassGroup[] = [];
    $('[class*="gradeGroup__header"]').each((_, h) => {
      const year = $(h).text().replace(/\s+/g, "").trim();
      const body = $(h).nextAll('[class*="gradeGroup__body"]').first();
      body.find('[class*="classRooms__header"]').each((_, ch) => {
        const className = $(ch).text().replace(/\s+/g, "").trim();
        const room = $(ch).nextAll('[class*="classRooms__body"]').first();
        const members: string[] = [];
        room.find('a[href^="/characters/"]').each((_, a) => {
          const key = ($(a).attr("href") ?? "").split("/")[2];
          if (key && !members.includes(key)) members.push(key);
        });
        if (year && className && members.length) groups.push({ year, className, members });
      });
    });
    return groups;
  } catch (e) {
    console.warn(`[classes] failed: ${(e as Error).message}`);
    return [];
  }
}

export function applyClasses(characters: Character[], groups: ClassGroup[]): { characters: Character[]; classes: ClassGroup[] } {
  const slugByKey = new Map(characters.map((c) => [normalizeName(c.nameEn), c.slug]));
  const info = new Map<string, { schoolClass: string; year: string }>();
  const classes: ClassGroup[] = [];
  for (const g of groups) {
    const members = g.members.map((k) => slugByKey.get(normalizeName(k))).filter((s): s is string => !!s);
    if (!members.length) continue;
    classes.push({ year: g.year, className: g.className, members });
    for (const m of members) info.set(m, { schoolClass: g.className, year: g.year });
  }
  return {
    characters: characters.map((c) => (info.has(c.slug) ? { ...c, ...info.get(c.slug)! } : c)),
    classes,
  };
}
