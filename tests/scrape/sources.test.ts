// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { scrapeOfficial, OFFICIAL_API } from "../../scripts/scrape/official";
import { scrapeTools, TOOLS_LIST_URL, TOOLS_BASE } from "../../scripts/scrape/tools";
import { scrapeWiki, WIKI_LIST_URL } from "../../scripts/scrape/wiki";
import { scrapeFandom, FANDOM_URL } from "../../scripts/scrape/fandom";
import { fakeFetch, fixture } from "./helpers";

const failing = async () => {
  throw new Error("network down");
};

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("official", () => {
  it("parses the CMS JSON into characters with nameEn, image and profile", async () => {
    const list = await scrapeOfficial(fakeFetch({ [OFFICIAL_API]: fixture("official-characters.json") }));
    expect(list.length).toBeGreaterThanOrEqual(10);
    const sw = list.find((c) => c.nameEn === "Special Week")!;
    expect(sw.image).toMatch(/^https:\/\//);
    expect(sw.voiceActor).toBe("Azumi Waki");
    expect(sw.birthday).toBe("May 2");
    expect(sw.height).toBe("158cm");
    expect(sw.profile!.length).toBeLessThanOrEqual(301);
    expect(sw.sources).toEqual([{ name: "official", url: expect.stringContaining("umamusume.com") }]);
  });
  it("keeps only the playable `umamusume` group (not staff/sires in `other`)", async () => {
    const list = await scrapeOfficial(fakeFetch({ [OFFICIAL_API]: fixture("official-characters.json") }));
    expect(list.map((c) => c.nameEn)).not.toContain("Happy Meek");
    expect(list).toHaveLength(10);
  });
  it("returns [] on failure or malformed payload", async () => {
    expect(await scrapeOfficial(failing)).toEqual([]);
    expect(await scrapeOfficial(fakeFetch({ [OFFICIAL_API]: "<html>nope</html>" }))).toEqual([]);
  });
});

describe("tools", () => {
  it("parses list + detail pages", async () => {
    const list = await scrapeTools(
      fakeFetch({
        [TOOLS_LIST_URL]: fixture("tools-list.html"),
        [`${TOOLS_BASE}/characters/specialweek`]: fixture("tools-detail.html"),
      }),
    );
    expect(list.length).toBeGreaterThanOrEqual(5);
    const sw = list.find((c) => c.nameEn === "Special Week")!;
    expect(sw.nameJp).toBe("スペシャルウィーク");
    expect(sw.image).toMatch(/^https:\/\/static\.kouryaku\.tools\//);
    expect(sw.height).toBe("158cm");
    expect(sw.threeSizes).toBe("B81・W56・H81");
    expect(sw.dorm).toBe("Ritto");
    expect(sw.year).toBe("中等部3年");
    expect(sw.birthday).toBe("May 2");
    // detail fetch failed for the others: still returned from the list (key only, nameEn unknown)
    expect(list.every((c) => c.image)).toBe(true);
  });
  it("returns [] when the list cannot be fetched", async () => {
    expect(await scrapeTools(failing)).toEqual([]);
  });
});

describe("wiki", () => {
  it("parses the character list", async () => {
    const list = await scrapeWiki(fakeFetch({ [WIKI_LIST_URL]: fixture("wiki-list.html") }));
    expect(list.length).toBeGreaterThanOrEqual(5);
    const sw = list.find((c) => c.nameEn === "Special Week")!;
    expect(sw.image).toBe("https://umamusu.wiki/w/thumb.php?f=Special_Week_%28Icon%29.png&width=280");
    expect(sw.sources![0].url).toBe("https://umamusu.wiki/Special_Week");
  });
  it("returns [] on failure", async () => {
    expect(await scrapeWiki(failing)).toEqual([]);
  });
});

describe("fandom", () => {
  it("parses the category page and skips sub-categories", async () => {
    const list = await scrapeFandom(fakeFetch({ [FANDOM_URL]: fixture("fandom-category.html") }));
    expect(list.map((c) => c.nameEn)).toEqual(["Special Week", "Silence Suzuka"]);
    expect(list[0].image).toContain("static.wikia.nocookie.net");
  });
  it("returns [] on failure and on a Cloudflare challenge page", async () => {
    expect(await scrapeFandom(failing)).toEqual([]);
    expect(await scrapeFandom(fakeFetch({ [FANDOM_URL]: "<html><title>Just a moment...</title></html>" }))).toEqual([]);
  });
});
