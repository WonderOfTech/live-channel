// @vitest-environment node
import { describe, expect, it } from "vitest";
import { failedSources, merge, previousSourceCounts } from "../../scripts/scrape/merge";
import { slugify, type Character } from "../../src/lib/characters";

const empty = { official: [], tools: [], wiki: [], fandom: [] };
const src = (name: "official" | "tools" | "wiki" | "fandom") => [{ name, url: `https://${name}.example/x` }];

describe("slugify", () => {
  it("makes url slugs", () => {
    expect(slugify("Special Week")).toBe("special-week");
    expect(slugify("T.M. Opera O")).toBe("t-m-opera-o");
  });
});

describe("merge", () => {
  it("official fields win over tools/wiki/fandom", () => {
    const out = merge(
      {
        official: [{ nameEn: "Special Week", image: "o.png", height: "158cm", sources: src("official") }],
        tools: [{ nameEn: "Special Week", image: "t.png", height: "160cm", dorm: "Ritto", sources: src("tools") }],
        wiki: [{ nameEn: "special  week", image: "w.png", height: "161cm", sources: src("wiki") }],
        fandom: [{ nameEn: "Special-Week", image: "f.png", sources: src("fandom") }],
      },
      [],
    );
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ slug: "special-week", image: "o.png", height: "158cm", dorm: "Ritto" });
    expect(out[0].sources.map((s) => s.name)).toEqual(["official", "tools", "wiki", "fandom"]);
  });

  it("matches tools entries without nameEn by key and takes the name from the other sources", () => {
    const out = merge(
      {
        ...empty,
        official: [{ nameEn: "Special Week", image: "o.png", sources: src("official") }],
        tools: [{ key: "specialweek", nameJp: "スペシャルウィーク", image: "t.png", sources: src("tools") }],
      },
      [],
    );
    expect(out).toHaveLength(1);
    expect(out[0].nameJp).toBe("スペシャルウィーク");
  });

  it("drops characters without image or nameEn", () => {
    const out = merge(
      {
        ...empty,
        official: [
          { nameEn: "No Image", sources: src("official") },
          { image: "x.png", sources: src("official") },
          { nameEn: "Good One", image: "g.png", sources: src("official") },
        ],
      },
      [],
    );
    expect(out.map((c) => c.nameEn)).toEqual(["Good One"]);
  });

  const prevSW: Character = {
    slug: "special-week",
    nameEn: "Special Week",
    image: "old-o.png",
    height: "158cm",
    voiceActor: "Azumi Waki",
    sources: src("official"),
  };

  it("previous data never beats fresh data: official failed, fresh tools value wins", () => {
    const out = merge(
      { ...empty, tools: [{ nameEn: "Special Week", image: "t.png", height: "160cm", dorm: "Ritto", sources: src("tools") }] },
      [prevSW],
    );
    expect(out[0]).toMatchObject({ image: "t.png", height: "160cm", dorm: "Ritto", voiceActor: "Azumi Waki" });
    expect(out[0].sources.map((s) => s.name).sort()).toEqual(["official", "tools"]);
  });

  it("fills a field missing in every fresh source from the previous record (partial tools failure)", () => {
    const out = merge(
      {
        ...empty,
        official: [{ nameEn: "Special Week", image: "o.png", sources: src("official") }],
        tools: [{ key: "specialweek", image: "t.png", sources: src("tools") }], // detail fetch failed: no fields
      },
      [{ ...prevSW, dorm: "Ritto", threeSizes: "B81", sources: [...src("official"), ...src("tools")] }],
    );
    expect(out[0]).toMatchObject({ image: "o.png", dorm: "Ritto", threeSizes: "B81" });
  });

  it("prefers the wiki spelling over tools for nameEn when official is absent", () => {
    const out = merge(
      {
        ...empty,
        tools: [{ key: "tapdancecity", nameEn: "tapdancecity", image: "t.png", sources: src("tools") }],
        wiki: [{ nameEn: "Tap Dance City", image: "w.png", sources: src("wiki") }],
      },
      [],
    );
    expect(out.map((c) => c.nameEn)).toEqual(["Tap Dance City"]);
  });

  it("drops wiki-only and fandom-only entries (not official/tools)", () => {
    const out = merge(
      {
        ...empty,
        official: [{ nameEn: "Special Week", image: "o.png", sources: src("official") }],
        wiki: [
          { nameEn: "Special Week", image: "w.png", sources: src("wiki") },
          { nameEn: "Some Horse", image: "h.png", sources: src("wiki") },
        ],
        fandom: [{ nameEn: "Fandom Only", image: "f.png", sources: src("fandom") }],
      },
      [],
    );
    expect(out.map((c) => c.nameEn)).toEqual(["Special Week"]);
  });

  it("keeps previous characters whose source failed entirely, drops ones removed by a healthy source", () => {
    const previous: Character[] = [
      { slug: "a-one", nameEn: "A One", image: "a.png", sources: src("official") },
      { slug: "b-two", nameEn: "B Two", image: "b.png", sources: src("tools") },
    ];
    const out = merge({ ...empty, tools: [{ nameEn: "C Three", image: "c.png", sources: src("tools") }] }, previous);
    expect(out.map((c) => c.slug).sort()).toEqual(["a-one", "c-three"]);
  });

  const manyPrevious = (n: number, source: "official" | "tools" = "tools"): Character[] =>
    Array.from({ length: n }, (_, i) => ({
      slug: `char-${i}`,
      nameEn: `Char ${i}`,
      image: `old-${i}.png`,
      height: "150cm",
      sources: src(source),
    }));
  const freshTools = (indexes: number[]) =>
    indexes.map((i) => ({ nameEn: `Char ${i}`, image: `new-${i}.png`, height: "151cm", sources: src("tools") }));

  it("treats a source returning under 80% of its previous count as failed and rescues omitted characters", () => {
    const previous = manyPrevious(10);
    const perSource = { ...empty, tools: freshTools([0, 1]) };
    expect(previousSourceCounts(previous).tools).toBe(10);
    expect(failedSources(perSource, previous)).toContain("tools");
    const out = merge(perSource, previous);
    expect(out).toHaveLength(10);
    expect(out.find((c) => c.slug === "char-0")).toMatchObject({ image: "new-0.png", height: "151cm" });
    expect(out.find((c) => c.slug === "char-9")).toMatchObject({ image: "old-9.png", height: "150cm" });
    expect(out.find((c) => c.slug === "char-9")?.sources.map((x) => x.name)).toEqual(["tools"]);
  });

  it("does not rescue omitted characters when a source returns exactly 80% of its previous count", () => {
    const previous = manyPrevious(10);
    const perSource = { ...empty, tools: freshTools([0, 1, 2, 3, 4, 5, 6, 7]) };
    expect(failedSources(perSource, previous)).not.toContain("tools");
    expect(merge(perSource, previous)).toHaveLength(8);
  });

  it("allowShrink disables rescue for a deliberate smaller result", () => {
    const previous = manyPrevious(10);
    const perSource = { ...empty, tools: freshTools([0, 1]) };
    expect(failedSources(perSource, previous, { allowShrink: true })).toEqual([]);
    expect(merge(perSource, previous, { allowShrink: true })).toHaveLength(2);
  });

  it("rescues previous official characters when official returns a partial list", () => {
    const previous = manyPrevious(5, "official");
    const out = merge(
      { ...empty, official: [{ nameEn: "Char 0", image: "new-official.png", sources: src("official") }] },
      previous,
    );
    expect(out).toHaveLength(5);
    expect(out.find((c) => c.slug === "char-0")?.image).toBe("new-official.png");
  });

  it("keeps a tools-only character when tools fails but wiki still lists it", () => {
    const previous: Character[] = [
      { slug: "special-week", nameEn: "Special Week", image: "o.png", sources: [...src("official"), ...src("tools"), ...src("wiki")] },
      { slug: "gold-ship", nameEn: "Gold Ship", image: "t.png", height: "170cm", sources: [...src("tools"), ...src("wiki")] },
    ];
    const out = merge(
      {
        ...empty,
        official: [{ nameEn: "Special Week", image: "o.png", sources: src("official") }],
        wiki: [
          { nameEn: "Special Week", image: "w.png", sources: src("wiki") },
          { nameEn: "Gold Ship", image: "w2.png", sources: src("wiki") },
          { nameEn: "Some Horse", image: "h.png", sources: src("wiki") },
        ],
      },
      previous,
    );
    expect(out.map((c) => c.slug)).toEqual(["gold-ship", "special-week"]);
    const gold = out.find((c) => c.slug === "gold-ship")!;
    expect(gold.height).toBe("170cm");
    expect(gold.sources.map((s) => s.name)).toEqual(["tools", "wiki"]);
  });
});
