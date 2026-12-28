import {
  weekStart, weekTabName, dayDate, formatDayDate, parseCsv, parseWorklog, fetchWorklog, dayIndex, slotHour, currentSlotIndex,
  collectNames, SHEET_ID,
} from "../../src/lib/schedule";
import { fixtureRows } from "../fixtures/worklog";

const toCsv = (rows: string[][]) => rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");

describe("week helpers", () => {
  it("weekStart returns Monday 00:00 local", () => {
    const s = weekStart(new Date(2026, 11, 9, 15, 30));
    expect([s.getFullYear(), s.getMonth(), s.getDate(), s.getHours()]).toEqual([2026, 11, 7, 0]);
    expect(weekStart(new Date(2026, 11, 13)).getDate()).toBe(7);
  });
  it("weekTabName", () => {
    expect(weekTabName(new Date(2026, 11, 9))).toBe("07/12 - 13/12");
    expect(weekTabName(new Date(2026, 11, 31))).toBe("28/12 - 03/01");
    expect(weekTabName(new Date(2027, 0, 3))).toBe("28/12 - 03/01");
  });
  it("dayDate and formatDayDate label each column", () => {
    expect(formatDayDate(dayDate(new Date(2026, 11, 9), 0))).toBe("07/12");
    expect(formatDayDate(dayDate(new Date(2026, 11, 9), 6))).toBe("13/12");
    expect(formatDayDate(dayDate(new Date(2026, 11, 31), 6))).toBe("03/01");
  });
  it("dayIndex Mon=0..Sun=6", () => {
    expect(dayIndex(new Date(2026, 11, 7))).toBe(0);
    expect(dayIndex(new Date(2026, 11, 13))).toBe(6);
  });
});

describe("parseCsv", () => {
  it("handles quoted commas, newlines and escaped quotes", () => {
    expect(parseCsv('a,"b,c","d\ne"\r\n"x ""y""",,z')).toEqual([
      ["a", "b,c", "d\ne"],
      ['x "y"', "", "z"],
    ]);
  });
});

describe("parseWorklog", () => {
  it("parses fixture", () => {
    const w = parseWorklog(fixtureRows)!;
    expect(w.title).toBe("Worklog 07/12/2026 - 13/12/2026");
    expect(w.days).toHaveLength(7);
    expect(w.days[6]).toBe("Umaday");
    expect(w.slots).toHaveLength(4);
    expect(w.slots[1].cells).toEqual(["Chrono", "Chrono", "Chrono", "Chrono", "", "", ""]);
    expect(w.umaday).toBe("Sakura");
  });
  it("umaday from next non-empty cell", () => {
    const rows = [...fixtureRows.slice(0, 6), ["Umaday của tuần này:", "", "Lan"]];
    expect(parseWorklog(rows)!.umaday).toBe("Lan");
    expect(parseWorklog(rows)!.slots).toHaveLength(4);
  });
  it("handles title merged into the header cell", () => {
    const rows = [
      ["Worklog 07/12/2026 - 13/12/2026 Khung giờ / Ca", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Umaday"],
      ...fixtureRows.slice(2),
    ];
    const w = parseWorklog(rows)!;
    expect(w.title).toContain("07/12/2026");
    expect(w.slots).toHaveLength(4);
    expect(w.days).toHaveLength(7);
  });
  it("returns null when header label absent", () => {
    expect(parseWorklog([["Worklog"], ["foo", "bar"]])).toBeNull();
  });
});

describe("slotHour", () => {
  it("parses hour", () => {
    expect(slotHour("7h chiều (19h)")).toBe(19);
    expect(slotHour("17h (Riêng Umaday)")).toBe(17);
    expect(slotHour("7h sáng")).toBe(7);
  });
});

describe("currentSlotIndex", () => {
  const labels = ["7h sáng", "10h trưa", "17h (Riêng Umaday)", "7h chiều (19h)"];
  it("latest slot with hour <= now", () => {
    expect(currentSlotIndex(labels, 11)).toBe(1);
    expect(currentSlotIndex(labels, 19)).toBe(3);
    expect(currentSlotIndex(labels, 23)).toBe(3);
  });
  it("next slot if none yet, -1 if no slots", () => {
    expect(currentSlotIndex(labels, 3)).toBe(0);
    expect(currentSlotIndex([], 3)).toBe(-1);
  });
});

describe("collectNames", () => {
  it("unique sorted names without '-' or empty", () => {
    expect(collectNames(parseWorklog(fixtureRows)!)).toEqual(["Chrono", "Manhh", "Merlin", "Sakura"]);
  });
});

describe("fetchWorklog", () => {
  const d = new Date(2026, 11, 9);
  const resp = (body: string, ok = true) => Promise.resolve({ ok, text: () => Promise.resolve(body) } as Response);

  it("ok and builds URL", async () => {
    const f = vi.fn((_url: string) => resp(toCsv(fixtureRows)));
    const r = await fetchWorklog(d, f as unknown as typeof fetch);
    expect(r.status).toBe("ok");
    expect(f.mock.calls[0][0]).toBe(
      `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&headers=0&sheet=${encodeURIComponent("07/12 - 13/12")}`,
    );
  });
  it("error on HTML body", async () => {
    const r = await fetchWorklog(d, (() => resp("<!DOCTYPE html><html></html>")) as unknown as typeof fetch);
    expect(r.status).toBe("error");
  });
  it("error on network failure / non-ok", async () => {
    expect((await fetchWorklog(d, (() => Promise.reject(new Error("x"))) as unknown as typeof fetch)).status).toBe("error");
    expect((await fetchWorklog(d, (() => resp("", false)) as unknown as typeof fetch)).status).toBe("error");
  });
  it("missing when title week mismatches", async () => {
    const other = [["Worklog 30/11/2026 - 06/12/2026"], ...fixtureRows.slice(1)];
    const r = await fetchWorklog(d, (() => resp(toCsv(other))) as unknown as typeof fetch);
    expect(r.status).toBe("missing");
  });
});
