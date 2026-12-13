import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { mapScriptResult, validateShift } from "../../supabase/functions/_shared/shift";
import { HttpError } from "../../supabase/functions/_shared/validate";
import { fixtureRows } from "../fixtures/worklog";

const good = { tab: "07/12 - 13/12", day: 4, slot: "10h trưa", name: "Merlin" };

const code = (fn: () => unknown) => {
  try { fn(); } catch (e) { return e instanceof HttpError ? `${e.status}:${e.code}` : String(e); }
  return "ok";
};

describe("validateShift", () => {
  it("accepts a valid request and trims", () => {
    expect(validateShift({ ...good, name: "  Merlin  " })).toEqual(good);
    expect(validateShift({ ...good, name: "Nguyễn Văn A" }).name).toBe("Nguyễn Văn A");
  });

  it.each([
    [{ tab: "07/12/2026" }],
    [{ day: 7 }],
    [{ day: "4" }],
    [{ day: 1.5 }],
    [{ slot: "  " }],
    [{ name: "" }],
    [{ name: "=HYPERLINK(\"x\")" }],
    [{ name: "+1" }],
    [{ name: "-x" }],
    [{ name: "@x" }],
  ])("rejects %j", (patch) => {
    expect(code(() => validateShift({ ...good, ...patch }))).toBe("400:invalid_body");
  });
});

describe("mapScriptResult", () => {
  it("maps script replies", () => {
    expect(mapScriptResult({ ok: true })).toEqual({ ok: true });
    expect(code(() => mapScriptResult({ error: "taken", current: "Chrono" }))).toBe("409:taken");
    expect(code(() => mapScriptResult({ error: "no_tab" }))).toBe("404:no_tab");
    expect(code(() => mapScriptResult({ error: "no_slot" }))).toBe("409:no_slot");
    expect(code(() => mapScriptResult({ error: "busy" }))).toBe("503:busy");
    expect(code(() => mapScriptResult({ error: "unauthorized" }))).toBe("500:not_configured");
    expect(code(() => mapScriptResult(null))).toBe("502:sheet_error");
  });

  it("names the current holder when taken", () => {
    try { mapScriptResult({ error: "taken", current: "Chrono" }); } catch (e) {
      expect((e as Error).message).toBe("Ô này đã có người đăng ký: Chrono");
    }
  });
});

describe("Apps Script locateCell", () => {
  const src = readFileSync(resolve(process.cwd(), "google-apps-script/dang-ky-lich.gs"), "utf8");
  const { locateCell } = new Function(`${src}; return { locateCell };`)() as {
    locateCell: (v: string[][], day: number, slot: string) => { row?: number; col?: number; error?: string };
  };
  // Sheet rows are rectangular in getDisplayValues().
  const values = fixtureRows.map((r) => Array.from({ length: 8 }, (_, i) => r[i] ?? ""));

  it("finds the cell by slot label and day", () => {
    expect(locateCell(values, 4, "10h trưa")).toEqual({ row: 3, col: 5 });
    expect(locateCell(values, 6, "17h (Riêng Umaday)")).toEqual({ row: 4, col: 7 });
  });

  it("reports unknown slots and missing header", () => {
    expect(locateCell(values, 0, "Umaday của tuần này:")).toEqual({ error: "no_slot" });
    expect(locateCell(values, 0, "9h")).toEqual({ error: "no_slot" });
    expect(locateCell(values.slice(3), 0, "10h trưa")).toEqual({ error: "no_header" });
  });
});
