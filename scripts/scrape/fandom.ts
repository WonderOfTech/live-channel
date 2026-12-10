import * as cheerio from "cheerio";
import type { FetchHtml, Scraped } from "./types";

export const FANDOM_ORIGIN = "https://umamusume.fandom.com";
export const FANDOM_URL = `${FANDOM_ORIGIN}/wiki/Category:Characters`;

// NOTE: Fandom sits behind a Cloudflare challenge for non-browser clients. We do not try to bypass it: robots/403
// makes http.ts refuse, this returns [] and merge keeps previous data. Parser is written for the standard
// category-page markup (fixture is synthetic).
export async function scrapeFandom(fetchHtml: FetchHtml): Promise<Scraped[]> {
  try {
    const html = await fetchHtml(FANDOM_URL);
    if (/<title>\s*Just a moment/i.test(html)) throw new Error("Cloudflare challenge");
    const $ = cheerio.load(html);
    const out: Scraped[] = [];
    $(".category-page__member").each((_, el) => {
      const link = $(el).find("a.category-page__member-link").first();
      const href = link.attr("href");
      const nameEn = link.text().trim();
      if (!nameEn || !href || /^\/wiki\/(Category|File|Template):/.test(href)) return;
      const img = $(el).find("img").first();
      const dataSrc = img.attr("data-src");
      const src = dataSrc || img.attr("src");
      out.push({
        nameEn,
        image: src && /^https?:/.test(src) ? src : undefined,
        sources: [{ name: "fandom", url: new URL(href, FANDOM_ORIGIN).href }],
      });
    });
    return out;
  } catch (e) {
    console.warn(`[fandom] failed: ${(e as Error).message}`);
    return [];
  }
}
