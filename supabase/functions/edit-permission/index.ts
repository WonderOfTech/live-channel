import { json } from "../_shared/http.ts";
import { handle } from "../_shared/server.ts";
import { HttpError, isUuid, permissionPatch, readJsonBody, unwrap } from "../_shared/validate.ts";

/** Body: {table:"artists", id, displayName, addedBy} or {table:"permission_proofs", id, note, uploadedBy}. */
Deno.serve((req) =>
  handle(req, async ({ req, db }) => {
    const body = await readJsonBody(req);
    if (!isUuid(body.id)) throw new HttpError(400, "invalid_id", "Mã mục không hợp lệ");
    const patch = permissionPatch(body.table, body);
    if (body.table === "artists") patch.updated_at = new Date().toISOString();
    const rows = unwrap(
      await db.from(body.table as string).update(patch).eq("id", body.id).is("deleted_at", null).select("id"),
    ) as unknown[];
    if (rows.length === 0) throw new HttpError(404, "not_found", "Không tìm thấy mục cần sửa");
    return json({ ok: true });
  })
);
