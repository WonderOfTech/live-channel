import * as cheerio from "cheerio";
import type { FetchHtml, Scraped } from "./types";

export const WIKI_ORIGIN = "https://umamusu.wiki";
export const WIKI_LIST_URL = `${WIKI_ORIGIN}/List_of_Characters`;

export async function scrapeWiki(fetchHtml: FetchHtml): Promise<Scraped[]> {
  try {
    const $ = cheerio.load(await fetchHtml(WIKI_LIST_URL));
    const out: Scraped[] = [];
    const seen = new Set<string>();
    $(".icon-box").each((_, el) => {
      const link = $(el).find(".name-box a").first();
      const nameEn = link.text().trim();
      const href = link.attr("href");
      const img = $(el).find("img").first();
      // prefer the 2x candidate of srcset (sharper in the grid), fall back to src
      const hiRes = (img.attr("srcset") ?? "").split(",").map((s) => s.trim().split(/\s+/)[0]).filter(Boolean).pop();
      const src = hiRes || img.attr("src");
      if (!nameEn || !href || seen.has(nameEn)) return;
      seen.add(nameEn);
      out.push({
        nameEn,
        image: src ? new URL(src, WIKI_ORIGIN).href : undefined,
        sources: [{ name: "wiki", url: new URL(href, WIKI_ORIGIN).href }],
      });
    });
    return out;
  } catch (e) {
    console.warn(`[wiki] failed: ${(e as Error).message}`);
    return [];
  }
}
