import { json } from "../_shared/http.ts";
import { handle } from "../_shared/server.ts";
import { HttpError, normalizeHandle, readJsonBody, unwrap } from "../_shared/validate.ts";

Deno.serve((req) =>
  handle(req, async ({ req, db }) => {
    const body = await readJsonBody(req);
    const handleName = normalizeHandle(body.handle);
    if (!handleName) throw new HttpError(400, "invalid_handle", "Tên tài khoản không hợp lệ");
    const artist = unwrap(
      await db.from("artists").select("id").eq("handle", handleName).is("deleted_at", null).maybeSingle(),
    );
    if (!artist) throw new HttpError(404, "artist_not_found", "Không tìm thấy artist này");

    const rows = unwrap(
      await db.from("permission_proofs").select("id, image_path, note, uploaded_by, created_at")
        .eq("artist_id", artist.id).is("deleted_at", null).order("created_at", { ascending: false }),
    ) as { id: string; image_path: string; note: string | null; uploaded_by: string | null; created_at: string }[];
    if (rows.length === 0) return json({ proofs: [] });

    const signed = unwrap(await db.storage.from("proofs").createSignedUrls(rows.map((r) => r.image_path), 3600));
    const urlByPath = new Map<string, string | null>(
      (signed as { path: string | null; signedUrl: string }[]).map((s) => [s.path ?? "", s.signedUrl]),
    );
    const proofs = rows
      .map((r) => ({
        id: r.id,
        note: r.note,
        uploadedBy: r.uploaded_by,
        createdAt: r.created_at,
        url: urlByPath.get(r.image_path) ?? null,
      }))
      .filter((p) => p.url);
    return json({ proofs });
  })
);
