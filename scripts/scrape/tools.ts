import * as cheerio from "cheerio";
import type { FetchHtml, Scraped } from "./types";

export const TOOLS_BASE = "https://xn--gck1f423k.xn--1bvt37a.tools"; // ウマ娘.攻略.tools
export const TOOLS_LIST_URL = `${TOOLS_BASE}/characters`;

const DORMS: Record<string, string> = { 栗東寮: "Ritto", 美浦寮: "Miho" };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "5月2日" -> "May 2" (same format as the official site). Unknown formats pass through. */
export function normalizeBirthday(v: string | undefined): string | undefined {
  const m = v && /^(\d{1,2})月(\d{1,2})日$/.exec(v);
  return m ? `${MONTHS[Number(m[1]) - 1] ?? m[1]} ${Number(m[2])}` : v;
}

export function parseToolsList(html: string): { slug: string; nameJp: string; image?: string }[] {
  const $ = cheerio.load(html);
  const out: { slug: string; nameJp: string; image?: string }[] = [];
  const seen = new Set<string>();
  $('a[href^="/characters/"]').each((_, a) => {
    const slug = ($(a).attr("href") ?? "").split("/")[2];
    if (!slug || !/^[a-z0-9]+$/i.test(slug) || seen.has(slug)) return;
    const nameJp = $(a).find('[class*="__name"]').first().text().trim();
    if (!nameJp) return;
    seen.add(slug);
    out.push({ slug, nameJp, image: $(a).find("img").first().attr("src") || undefined });
  });
  return out;
}

export function parseToolsDetail(html: string): Partial<Scraped> & { nameEn?: string } {
  const $ = cheerio.load(html);
  const keywords = ($('meta[name="keywords"]').attr("content") ?? "").split(",").map((s) => s.trim());
  // "ウマ娘,<JP>,<EN>,色,..."
  const nameEn = keywords[2] && /^[A-Za-z]/.test(keywords[2]) ? keywords[2] : undefined;
  const fields = new Map<string, string>();
  $('[class*="labelLine__label"]').each((_, el) => {
    const label = $(el).text().trim();
    const value = $(el).next().text().replace(/\s+/g, "").trim();
    if (label && value && !fields.has(label)) fields.set(label, value);
  });
  const height = fields.get("身長");
  const dorm = fields.get("寮");
  return {
    nameEn,
    birthday: normalizeBirthday(fields.get("誕生日")),
    height: height ? (/^\d+$/.test(height) ? `${height}cm` : height) : undefined,
    threeSizes: fields.get("スリーサイズ"),
    dorm: dorm ? (DORMS[dorm] ?? dorm) : undefined,
    year: fields.get("学年"),
  };
}

export async function scrapeTools(fetchHtml: FetchHtml): Promise<Scraped[]> {
  let list: ReturnType<typeof parseToolsList>;
  try {
    list = parseToolsList(await fetchHtml(TOOLS_LIST_URL));
  } catch (e) {
    console.warn(`[tools] failed: ${(e as Error).message}`);
    return [];
  }
  const out: Scraped[] = [];
  for (const item of list) {
    const url = `${TOOLS_BASE}/characters/${item.slug}`;
    let detail: ReturnType<typeof parseToolsDetail> = {};
    try {
      detail = parseToolsDetail(await fetchHtml(url));
    } catch (e) {
      console.warn(`[tools] detail ${item.slug} failed: ${(e as Error).message}`);
    }
    const entry: Scraped = { ...detail, key: item.slug, nameJp: item.nameJp, image: item.image, sources: [{ name: "tools", url }] };
    for (const k of Object.keys(entry) as (keyof Scraped)[]) if (entry[k] === undefined) delete entry[k];
    out.push(entry);
  }
  return out;
}
