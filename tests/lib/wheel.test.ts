import {
  HISTORY_LIMIT, activeEntries, addName, emptyWheel, indexAt, loadWheel, randomIndex,
  recordSpin, removeEntry, removedCount, saveWheel, targetRotation, wheelLabel,
} from "../../src/lib/wheel";

const base = [{ id: "uma:a", name: "Special Week" }, { id: "uma:b", name: "Oguri Cap" }];
const names = (s = emptyWheel()) => activeEntries(base, s).map((e) => e.name);

beforeEach(() => localStorage.clear());

describe("wheel list", () => {
  it("adds a name once, ignoring case and spacing", () => {
    const s = addName(base, emptyWheel(), "  Tên  mới ")!;
    expect(names(s)).toEqual(["Tên mới", "Special Week", "Oguri Cap"]);
    expect(addName(base, s, "TÊN MỚI")).toBeNull();
    expect(addName(base, s, "oguri cap")).toBeNull();
    expect(addName(base, s, "   ")).toBeNull();
  });

  it("re-adding a removed source name restores the original entry", () => {
    const s = removeEntry(emptyWheel(), base[0]);
    expect(names(s)).toEqual(["Oguri Cap"]);
    expect(addName(base, s, "special week")).toEqual(emptyWheel());
  });

  it("manual removal deletes a custom name", () => {
    const s = addName(base, emptyWheel(), "X")!;
    const next = removeEntry(s, activeEntries(base, s)[0]);
    expect(next.added).toEqual([]);
    expect(removedCount(base, next)).toBe(0);
  });
});

describe("recordSpin", () => {
  it("keep mode records only; remove mode also takes the winner off", () => {
    const keep = recordSpin(emptyWheel(), base[0], "2026-12-25T00:00:00Z");
    expect(names(keep)).toHaveLength(2);
    expect(keep.history[0].name).toBe("Special Week");
    const rem = recordSpin({ ...emptyWheel(), mode: "remove" }, base[0], "2026-12-25T00:00:00Z");
    expect(names(rem)).toEqual(["Oguri Cap"]);
    expect(removedCount(base, rem)).toBe(1);
  });

  it("caps the history", () => {
    let s = emptyWheel();
    for (let i = 0; i < HISTORY_LIMIT + 5; i++) s = recordSpin(s, base[0], "2026-12-25T00:00:00Z");
    expect(s.history).toHaveLength(HISTORY_LIMIT);
  });
});

describe("storage", () => {
  it("round-trips each wheel separately", () => {
    const s = recordSpin({ ...emptyWheel(), mode: "remove" }, base[0], "2026-12-25T00:00:00Z");
    saveWheel("uma", s);
    expect(loadWheel("uma")).toEqual(s);
    expect(loadWheel("artist")).toEqual(emptyWheel());
  });

  it("survives broken data", () => {
    localStorage.setItem("lyc.wheel.uma", "{oops");
    expect(loadWheel("uma")).toEqual(emptyWheel());
    localStorage.setItem("lyc.wheel.uma", JSON.stringify({ removed: 3, added: [null], history: [{ name: "a", at: "x" }] }));
    expect(loadWheel("uma")).toEqual(emptyWheel());
  });
});

describe("geometry", () => {
  it("always lands on the chosen slice, spinning forward", () => {
    for (const n of [1, 2, 7, 145]) for (let i = 0; i < n; i++) for (const w of [0.15, 0.85]) {
      const r = targetRotation(1234.5, i, n, 6, w);
      expect(indexAt(r, n)).toBe(i);
      expect(r).toBeGreaterThanOrEqual(1234.5 + 6 * 360);
    }
  });

  it("randomIndex stays in range and reaches every slice", () => {
    const seen = new Set(Array.from({ length: 500 }, () => randomIndex(5)));
    expect([...seen].sort()).toEqual([0, 1, 2, 3, 4]);
  });
});

describe("wheelLabel", () => {
  it("leaves names that fit alone", () => {
    expect(wheelLabel("Special Week", 15)).toBe("Special Week");
    expect(wheelLabel("神爆@2日目", 15)).toBe("神爆@2日目");
  });

  it("drops the @event suffix of a long name first", () => {
    expect(wheelLabel("白河フナ@C109火曜日 南地区 南２ホール ｄ25b", 15)).toBe("白河フナ");
    expect(wheelLabel("Takiki＠C109 (火) 南２ホール ａ16ab", 15)).toBe("Takiki");
  });

  it("cuts by glyph width, so Japanese gets fewer characters than Latin", () => {
    expect(wheelLabel("あ".repeat(30), 10)).toBe(`${"あ".repeat(8)}…`);
    expect(wheelLabel("a".repeat(30), 10)).toBe(`${"a".repeat(15)}…`);
  });

  it("keeps something when the name starts with @", () => {
    expect(wheelLabel(`@${"a".repeat(30)}`, 10)).toMatch(/^@a+…$/);
  });
});
