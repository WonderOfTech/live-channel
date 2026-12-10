// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { applyClasses, scrapeClasses, TOOLS_CLASS_URL } from "../../scripts/scrape/classes";
import type { Character } from "../../src/lib/characters";
import { fakeFetch, fixture } from "./helpers";

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("classes", () => {
  it("parses year, class name and member keys", async () => {
    const groups = await scrapeClasses(fakeFetch({ [TOOLS_CLASS_URL]: fixture("tools-class.html") }));
    expect(groups.length).toBeGreaterThanOrEqual(2);
    const g = groups[0];
    expect(g.year).toBe("中等部3年");
    expect(g.className).toBe("A組");
    expect(g.members).toContain("specialweek");
    expect(groups.every((x) => x.members.length > 0)).toBe(true);
  });
  it("returns [] on failure", async () => {
    expect(await scrapeClasses(async () => { throw new Error("x"); })).toEqual([]);
  });
  it("applyClasses maps tools keys to character slugs, drops unknowns and fills schoolClass/year", () => {
    const chars: Character[] = [
      { slug: "special-week", nameEn: "Special Week", image: "i", sources: [] },
      { slug: "other", nameEn: "Other", image: "i", sources: [] },
    ];
    const r = applyClasses(chars, [{ year: "中等部3年", className: "A組", members: ["specialweek", "ghost"] }]);
    expect(r.classes).toEqual([{ year: "中等部3年", className: "A組", members: ["special-week"] }]);
    expect(r.characters[0]).toMatchObject({ schoolClass: "A組", year: "中等部3年" });
    expect(r.characters[1].schoolClass).toBeUndefined();
  });
});
