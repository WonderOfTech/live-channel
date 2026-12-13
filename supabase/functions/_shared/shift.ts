// Pure helpers (web-standard only) for register-shift, so Vitest can import them.
import { HttpError, MAX_NAME, cleanText } from "./validate.ts";

export type ShiftRequest = { tab: string; day: number; slot: string; name: string };

const TAB_RE = /^\d{2}\/\d{2} - \d{2}\/\d{2}$/;
// Letters (any script), digits, spaces and a few separators; no leading formula characters.
const NAME_RE = /^[\p{L}\p{N}][\p{L}\p{N} ._'()-]*$/u;

export function validateShift(body: Record<string, unknown>): ShiftRequest {
  const bad = (message: string) => new HttpError(400, "invalid_body", message);
  const tab = cleanText(body.tab, 20);
  if (!TAB_RE.test(tab)) throw bad("Tuần không hợp lệ");
  const day = body.day;
  if (typeof day !== "number" || !Number.isInteger(day) || day < 0 || day > 6) throw bad("Ngày không hợp lệ");
  const slot = cleanText(body.slot, 60);
  if (!slot) throw bad("Hãy chọn khung giờ");
  const name = cleanText(body.name, MAX_NAME);
  if (!name) throw bad("Hãy nhập tên của bạn");
  if (!NAME_RE.test(name)) throw bad("Tên chỉ gồm chữ, số, khoảng trắng và . _ ' ( ) -");
  return { tab, day, slot, name };
}

/** Turn the Apps Script reply into the function's response body, or throw an HttpError. */
export function mapScriptResult(res: unknown): { ok: true } {
  const r = (res && typeof res === "object" ? res : {}) as { ok?: unknown; error?: unknown; current?: unknown };
  if (r.ok === true) return { ok: true };
  switch (r.error) {
    case "taken":
      throw new HttpError(409, "taken", `Ô này đã có người đăng ký${typeof r.current === "string" && r.current ? `: ${r.current}` : ""}`);
    case "no_tab":
      throw new HttpError(404, "no_tab", "Sheet chưa có tab lịch của tuần này");
    case "no_header":
    case "no_day":
    case "no_slot":
      throw new HttpError(409, r.error, "Không tìm thấy ô này trong sheet (có thể lịch vừa được sửa), hãy tải lại trang");
    case "busy":
      throw new HttpError(503, "busy", "Sheet đang bận, thử lại sau vài giây");
    case "unauthorized":
      throw new HttpError(500, "not_configured", "Cấu hình ghi Google Sheet chưa đúng (SECRET không khớp)");
    default:
      throw new HttpError(502, "sheet_error", "Không ghi được vào Google Sheet, thử lại sau");
  }
}
