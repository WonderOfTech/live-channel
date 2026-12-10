import { describe, expect, it, vi } from "vitest";
import { checkPasscode, clientIp, notConfiguredResponse, lockRemainingSec, verifyRequest, type AuthDb } from "../../supabase/functions/_shared/auth.ts";

const now = new Date("2026-01-01T12:00:00Z");
const ago = (min: number) => new Date(now.getTime() - min * 60_000);

describe("lockRemainingSec", () => {
  it("4 failures in 15 min → not locked", () => {
    expect(lockRemainingSec([ago(1), ago(2), ago(3), ago(4)], now)).toBe(0);
  });
  it("5 failures → locked, retryAfter = 15min - (now - last)", () => {
    expect(lockRemainingSec([ago(10), ago(8), ago(6), ago(4), ago(5)], now)).toBe(15 * 60 - 4 * 60);
  });
  it("failures older than 15 min ignored", () => {
    expect(lockRemainingSec([ago(30), ago(29), ago(28), ago(20), ago(16), ago(1)], now)).toBe(0);
  });
});

describe("checkPasscode", () => {
  it("missing", () => {
    expect(checkPasscode(null, "s", [], now)).toEqual({ ok: false, reason: "missing" });
    expect(checkPasscode("", "s", [], now)).toEqual({ ok: false, reason: "missing" });
  });
  it("wrong", () => {
    expect(checkPasscode("x", "s", [], now)).toEqual({ ok: false, reason: "wrong" });
  });
  it("ok", () => {
    expect(checkPasscode("s", "s", [], now)).toEqual({ ok: true });
  });
  it("locked even if passcode correct", () => {
    const f = [ago(5), ago(4), ago(3), ago(2), ago(1)];
    expect(checkPasscode("s", "s", f, now)).toEqual({ ok: false, reason: "locked", retryAfterSec: 14 * 60 });
  });
});

describe("verifyRequest", () => {
  const mk = (failures: Date[] = []) => {
    const db: AuthDb = {
      getFailures: vi.fn(async () => failures),
      recordFailure: vi.fn(async () => {}),
    };
    return db;
  };
  const req = (pass?: string) =>
    new Request("https://x.test/fn", {
      method: "POST",
      headers: { "x-forwarded-for": " 1.2.3.4 , 5.6.7.8", ...(pass ? { "x-team-passcode": pass } : {}) },
    });

  it("ok returns null", async () => {
    expect(await verifyRequest(req("s"), mk(), { expected: "s", now })).toBeNull();
  });
  it("missing → 401 missing, no failure recorded", async () => {
    const db = mk();
    const res = await verifyRequest(req(), db, { expected: "s", now });
    expect(res!.status).toBe(401);
    expect((await res!.json()).error).toBe("missing");
    expect(db.recordFailure).not.toHaveBeenCalled();
  });
  it("wrong → 401 and records failure for first forwarded IP", async () => {
    const db = mk();
    const res = await verifyRequest(req("bad"), db, { expected: "s", now });
    expect(res!.status).toBe(401);
    const body = await res!.json();
    expect(body.error).toBe("wrong");
    expect(body.message).toBe("Sai mã team");
    expect(db.recordFailure).toHaveBeenCalledWith("1.2.3.4", now);
    expect(res!.headers.get("access-control-allow-origin")).toBe("*");
  });
  it("locked → 429 with Retry-After", async () => {
    const f = [ago(5), ago(4), ago(3), ago(2), ago(1)];
    const res = await verifyRequest(req("s"), mk(f), { expected: "s", now });
    expect(res!.status).toBe(429);
    expect(res!.headers.get("retry-after")).toBe("840");
    const body = await res!.json();
    expect(body.error).toBe("locked");
    expect(body.retryAfterSec).toBe(840);
    expect(body.message).toContain("14 phút");
  });
});

describe("clientIp", () => {
  const r = (h: Record<string, string>) => new Request("https://x.test", { headers: h });
  it("prefers cf-connecting-ip, then x-real-ip, then first XFF, then unknown", () => {
    expect(clientIp(r({ "cf-connecting-ip": "1.1.1.1", "x-real-ip": "2.2.2.2", "x-forwarded-for": "3.3.3.3" }))).toBe("1.1.1.1");
    expect(clientIp(r({ "x-real-ip": "2.2.2.2", "x-forwarded-for": "3.3.3.3" }))).toBe("2.2.2.2");
    expect(clientIp(r({ "x-forwarded-for": " 3.3.3.3 , 4.4.4.4" }))).toBe("3.3.3.3");
    expect(clientIp(r({}))).toBe("unknown");
  });
});

describe("notConfiguredResponse", () => {
  it("null when the passcode is set", () => {
    expect(notConfiguredResponse("secret")).toBeNull();
  });
  it("500 not_configured when empty", async () => {
    const res = notConfiguredResponse("");
    expect(res!.status).toBe(500);
    const body = await res!.json();
    expect(body.error).toBe("not_configured");
    expect(body.message).toContain("TEAM_PASSCODE");
  });
});

describe("clientIp warning", () => {
  it("warns when it resolves to unknown", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(clientIp(new Request("https://x.test"))).toBe("unknown");
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
