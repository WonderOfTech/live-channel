import { foldSearchText, matchesSearch } from "../../src/lib/search";

describe("foldSearchText", () => {
  it("strips Vietnamese diacritics including đ", () => {
    expect(foldSearchText("Đặc Biệt Ước")).toBe("dac biet uoc");
    expect(foldSearchText("  Lớp   A ")).toBe("lop a");
  });
});

describe("matchesSearch", () => {
  it("matches case- and accent-insensitively", () => {
    expect(matchesSearch("dac biet", "Đặc Biệt")).toBe(true);
    expect(matchesSearch("SPECIAL", "Special Week")).toBe(true);
    expect(matchesSearch("lớp a", "A組 (Lớp A)")).toBe(true);
  });
  it("requires every query word", () => {
    expect(matchesSearch("special cap", "Special Week", "Oguri Cap")).toBe(true);
    expect(matchesSearch("special zzz", "Special Week")).toBe(false);
  });
  it("empty query matches everything", () => {
    expect(matchesSearch("", "anything")).toBe(true);
    expect(matchesSearch("  ")).toBe(true);
  });
});
