import { mergeOfficialNews, normalizePrInfo, type OfficialNewsFile } from "../../src/lib/officialNews";

const jpPayload = {
  response_code: 1,
  information_list: [
    { announce_id: 3644, title: "JP mới nhất", message: "", post_at: "2026-12-26 22:36:00", update_at: null, announce_label: 3, image: "", og_image: "" },
    { announce_id: 3607, title: "JP cũ hơn", message: "", post_at: "2026-12-22 12:00:00", update_at: null, announce_label: 1, image: "https://example.com/a.png", og_image: "" },
    { announce_id: 3644, title: "trùng", message: "", post_at: "2026-12-26 22:36:00", announce_label: 3 },
    { announce_id: 1, title: "", post_at: "2026-12-26 00:00:00", announce_label: 1 },
  ],
};
const enPayload = {
  response_code: 1,
  information_list: [
    { announce_id: 1237, title: "EN latest", message: "<p>body</p>", post_at: "2026-12-25 22:00:00", update_at: null, announce_label: 1, image: "https://example.com/en.png" },
  ],
};

describe("normalizePrInfo", () => {
  it("normalizes JP items: JST to UTC, category, detail URL, dedupe, skip invalid", () => {
    const items = normalizePrInfo(jpPayload, "uma_jp");
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      id: "uma_jp-3644", source: "uma_jp", title: "JP mới nhất", category: "Media",
      publishedAt: "2026-12-26T13:36:00.000Z",
      url: "https://umamusume.jp/news/detail?id=3644",
    });
    expect(items[0].imageUrl).toBeUndefined();
    expect(items[1].category).toBe("Game");
    expect(items[1].imageUrl).toBe("https://example.com/a.png");
  });

  it("normalizes EN items: post_at is UTC, /news/<id>/ URL", () => {
    const items = normalizePrInfo(enPayload, "uma_en");
    expect(items[0]).toMatchObject({
      id: "uma_en-1237", category: "Game",
      publishedAt: "2026-12-25T22:00:00.000Z",
      url: "https://umamusume.com/news/1237/",
      imageUrl: "https://example.com/en.png",
    });
  });

  it("throws on payload without information_list", () => {
    expect(() => normalizePrInfo({}, "uma_jp")).toThrow(/information_list/);
  });
});

describe("mergeOfficialNews guard", () => {
  const prev: OfficialNewsFile = {
    fetchedAt: "2026-12-26T00:00:00.000Z",
    sources: {
      uma_jp: { fetchedAt: "2026-12-26T00:00:00.000Z", count: 1 },
      uma_en: { fetchedAt: "2026-12-26T00:00:00.000Z", count: 1 },
    },
    items: [
      { id: "uma_jp-1", source: "uma_jp", title: "JP cũ", publishedAt: "2026-12-25T00:00:00.000Z", url: "https://umamusume.jp/news/detail?id=1" },
      { id: "uma_en-1", source: "uma_en", title: "EN cũ", publishedAt: "2026-12-25T01:00:00.000Z", url: "https://umamusume.com/news/1/" },
    ],
  };
  const now = new Date("2026-12-26T17:00:00.000Z");

  it("keeps previous items for a source that returned empty", () => {
    const { file, stale, updated } = mergeOfficialNews(prev, { uma_jp: normalizePrInfo(jpPayload, "uma_jp"), uma_en: [] }, now);
    expect(updated).toEqual(["uma_jp"]);
    expect(stale).toEqual(["uma_en"]);
    expect(file.items.some((i) => i.id === "uma_en-1")).toBe(true);
    expect(file.sources.uma_en?.fetchedAt).toBe("2026-12-26T00:00:00.000Z");
    expect(file.sources.uma_jp?.fetchedAt).toBe(now.toISOString());
  });

  it("keeps everything and old fetchedAt when no source refreshed", () => {
    const { file, updated } = mergeOfficialNews(prev, {}, now);
    expect(updated).toEqual([]);
    expect(file.items).toHaveLength(2);
    expect(file.fetchedAt).toBe(prev.fetchedAt);
  });
});
