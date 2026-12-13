import { json } from "../_shared/http.ts";
import { handle } from "../_shared/server.ts";
import { HttpError, readJsonBody } from "../_shared/validate.ts";
import { mapScriptResult, validateShift } from "../_shared/shift.ts";
import { sheetScriptConfig } from "../_shared/db.ts";

Deno.serve((req) =>
  handle(req, async ({ req }) => {
    const { url: scriptUrl, secret } = sheetScriptConfig();
    if (!scriptUrl || !secret) {
      throw new HttpError(500, "not_configured", "Chưa cấu hình ghi Google Sheet (SHEET_SCRIPT_URL / SHEET_SCRIPT_SECRET)");
    }
    const shift = validateShift(await readJsonBody(req));
    let res: Response;
    try {
      // Apps Script answers POST with a 302 to googleusercontent.com; fetch follows it as GET.
      res = await fetch(scriptUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...shift, secret }),
        redirect: "follow",
      });
    } catch (e) {
      console.error("register-shift: fetch failed", e);
      throw new HttpError(502, "sheet_error", "Không kết nối được Google Sheet, thử lại sau");
    }
    let data: unknown = null;
    try { data = await res.json(); } catch {
      console.error("register-shift: non-JSON reply", res.status);
    }
    return json(mapScriptResult(data));
  })
);
