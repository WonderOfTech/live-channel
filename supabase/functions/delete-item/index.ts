import { json } from "../_shared/http.ts";
import { handle } from "../_shared/server.ts";
import { HttpError, isTrashTable, isUuid, readJsonBody, unwrap } from "../_shared/validate.ts";

Deno.serve((req) =>
  handle(req, async ({ req, db }) => {
    const body = await readJsonBody(req);
    if (!isTrashTable(body.table)) throw new HttpError(400, "invalid_table", "Loại mục không hợp lệ");
    if (!isUuid(body.id)) throw new HttpError(400, "invalid_id", "Mã mục không hợp lệ");
    const { table, id } = body;

    if (table === "artists") {
      const { count, error } = await db.from("permission_proofs")
        .select("id", { count: "exact", head: true }).eq("artist_id", id).is("deleted_at", null);
      if (error) throw new Error(error.message);
      if ((count ?? 0) > 0) {
        throw new HttpError(409, "has_proofs", "Artist này vẫn còn minh chứng, hãy xóa hết minh chứng trước");
      }
    }
    const rows = unwrap(
      await db.from(table).update({ deleted_at: new Date().toISOString() }).eq("id", id).is("deleted_at", null).select("id"),
    ) as unknown[];
    if (rows.length === 0) throw new HttpError(404, "not_found", "Không tìm thấy mục cần xóa");
    return json({ ok: true });
  })
);
