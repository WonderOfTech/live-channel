import type { FetchHtml, Scraped } from "./types";
import { shorten } from "./types";

// umamusume.com/characters is a SvelteKit SPA; its data comes from this CMS endpoint (found in the JS bundle).
export const OFFICIAL_API = "https://en-portal.g.kuroco.app/rcms-api/4/characters";
export const OFFICIAL_PAGE = "https://umamusume.com/characters";

type Raw = {
  subject?: string;
  list_thumb?: string;
  top_thumb?: string;
  profile?: { va?: string; birthday?: string; height?: string; detail?: string };
};

export async function scrapeOfficial(fetchHtml: FetchHtml): Promise<Scraped[]> {
  try {
    const json = JSON.parse(await fetchHtml(OFFICIAL_API)) as { umamusume?: Raw[]; other?: Raw[] };
    // Structural signal: the CMS puts playable characters in `umamusume` and staff/sires/mascots in `other`.
    const raws = json.umamusume ?? [];
    const out: Scraped[] = [];
    for (const r of raws) {
      const nameEn = r.subject?.trim();
      if (!nameEn) continue;
      out.push({
        nameEn,
        image: r.list_thumb || r.top_thumb || undefined,
        voiceActor: r.profile?.va?.trim() || undefined,
        birthday: r.profile?.birthday?.trim() || undefined,
        height: r.profile?.height?.trim() || undefined,
        profile: shorten(r.profile?.detail),
        sources: [{ name: "official", url: OFFICIAL_PAGE }],
      });
    }
    return out;
  } catch (e) {
    console.warn(`[official] failed: ${(e as Error).message}`);
    return [];
  }
}
