// @vitest-environment node
import { describe, expect, it } from "vitest";
import { merge } from "../../scripts/scrape/merge";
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

  it("a failed source (empty array) keeps previous data for its fields", () => {
    const previous: Character[] = [
      {
        slug: "special-week",
        nameEn: "Special Week",
        image: "old-o.png",
        height: "158cm",
        voiceActor: "Azumi Waki",
        sources: src("official"),
      },
    ];
    const out = merge(
      {
        ...empty,
        tools: [{ nameEn: "Special Week", image: "t.png", height: "999cm", dorm: "Ritto", sources: src("tools") }],
      },
      previous,
    );
    expect(out[0]).toMatchObject({ image: "old-o.png", height: "158cm", voiceActor: "Azumi Waki", dorm: "Ritto" });
    expect(out[0].sources.map((s) => s.name).sort()).toEqual(["official", "tools"]);
  });

  it("keeps previous characters whose source failed entirely, drops ones removed by a healthy source", () => {
    const previous: Character[] = [
      { slug: "a-one", nameEn: "A One", image: "a.png", sources: src("official") },
      { slug: "b-two", nameEn: "B Two", image: "b.png", sources: src("tools") },
    ];
    const out = merge({ ...empty, tools: [{ nameEn: "C Three", image: "c.png", sources: src("tools") }] }, previous);
    expect(out.map((c) => c.slug).sort()).toEqual(["a-one", "c-three"]);
  });
});
