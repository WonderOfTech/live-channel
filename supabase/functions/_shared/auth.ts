// Pure module: web-standard APIs only. Never import db.ts here; the db is injected.
import { errorJson } from "./http.ts";

export const MAX_FAILURES = 5;
export const WINDOW_MS = 15 * 60 * 1000;
export const LOCK_MS = 15 * 60 * 1000;

export interface AuthDb {
  getFailures(ip: string, since: Date): Promise<Date[]>;
  recordFailure(ip: string, at: Date): Promise<void>;
}

export type PasscodeResult =
  | { ok: true }
  | { ok: false; reason: "missing" | "wrong" | "locked"; retryAfterSec?: number };

/** Seconds left on the lock (0 if not locked). Locked = >=5 failures within the last 15 min; lasts 15 min from the last failure. */
export function lockRemainingSec(failures: Date[], now: Date): number {
  const recent = failures.filter((f) => now.getTime() - f.getTime() < WINDOW_MS);
  if (recent.length < MAX_FAILURES) return 0;
  const last = Math.max(...recent.map((f) => f.getTime()));
  const remaining = LOCK_MS - (now.getTime() - last);
  return remaining > 0 ? Math.ceil(remaining / 1000) : 0;
}

function safeEqual(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

export function checkPasscode(
  given: string | null,
  expected: string,
  failures: Date[],
  now: Date,
): PasscodeResult {
  const retryAfterSec = lockRemainingSec(failures, now);
  if (retryAfterSec > 0) return { ok: false, reason: "locked", retryAfterSec };
  if (!given) return { ok: false, reason: "missing" };
  if (!expected || !safeEqual(given, expected)) return { ok: false, reason: "wrong" };
  return { ok: true };
}

export function clientIp(req: Request): string {
  // Prefer headers set by the platform edge (not appendable by the client).
  const h = req.headers;
  const ip =
    h.get("cf-connecting-ip")?.trim() ||
    h.get("x-real-ip")?.trim() ||
    h.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (!ip) console.warn("clientIp: no client IP header found; using shared 'unknown' bucket");
  return ip || "unknown";
}

/** 500 Response when the server-side passcode secret is empty (config error, not a client failure); else null. */
export function notConfiguredResponse(expected: string): Response | null {
  if (expected) return null;
  return errorJson(
    "not_configured",
    "Máy chủ chưa được cấu hình mã team (thiếu TEAM_PASSCODE). Hãy báo quản trị viên.",
    500,
  );
}

/** Returns an error Response (401/429) or null when the request is authorised. */
export async function verifyRequest(
  req: Request,
  db: AuthDb,
  opts: { expected: string; now?: Date },
): Promise<Response | null> {
  const now = opts.now ?? new Date();
  const ip = clientIp(req);
  const failures = await db.getFailures(ip, new Date(now.getTime() - WINDOW_MS));
  const result = checkPasscode(req.headers.get("x-team-passcode"), opts.expected, failures, now);
  if (result.ok) return null;
  if (result.reason === "locked") {
    const sec = result.retryAfterSec ?? 0;
    const min = Math.ceil(sec / 60);
    return errorJson(
      "locked",
      `Bạn đã bị khóa, thử lại sau ${min} phút`,
      429,
      { retryAfterSec: sec },
      { "Retry-After": String(sec) },
    );
  }
  if (result.reason === "wrong") {
    await db.recordFailure(ip, now);
    return errorJson("wrong", "Sai mã team", 401);
  }
  return errorJson("missing", "Vui lòng nhập mã team", 401);
}
