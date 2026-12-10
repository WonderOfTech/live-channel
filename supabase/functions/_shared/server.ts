// Deno-only (imports db.ts). Common request pipeline for every edge function.
import { errorJson, handleOptions } from "./http.ts";
import { notConfiguredResponse, verifyRequest } from "./auth.ts";
import { passcodeDb, serviceClient, teamPasscode, type ServiceClient } from "./db.ts";
import { HttpError } from "./validate.ts";

export type Ctx = { req: Request; db: ServiceClient };

/** OPTIONS -> POST only -> passcode check -> handler; errors become `{error,message}` JSON. */
export async function handle(req: Request, fn: (ctx: Ctx) => Promise<Response>): Promise<Response> {
  const pre = handleOptions(req);
  if (pre) return pre;
  if (req.method !== "POST") return errorJson("method_not_allowed", "Chỉ hỗ trợ phương thức POST", 405);
  try {
    const expected = teamPasscode();
    const misconfigured = notConfiguredResponse(expected);
    if (misconfigured) return misconfigured;
    const db = serviceClient();
    const denied = await verifyRequest(req, passcodeDb(db), { expected });
    if (denied) return denied;
    return await fn({ req, db });
  } catch (e) {
    if (e instanceof HttpError) return errorJson(e.code, e.message, e.status, e.extra);
    console.error(e);
    return errorJson("server_error", "Có lỗi máy chủ, vui lòng thử lại sau", 500);
  }
}
