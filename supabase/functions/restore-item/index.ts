import { json } from "../_shared/http.ts";
import { handle } from "../_shared/server.ts";
import {
  HttpError, artistLabel, isTrashTable, isUuid, postLabel, proofLabel, readJsonBody, unwrap,
} from "../_shared/validate.ts";

type Item = { table: string; id: string; label: string; deletedAt: string };

Deno.serve((req) =>
  handle(req, async ({ req, db }) => {
    const body = await readJsonBody(req);

    if (body.list === true) {
      const posts = unwrap(
        await db.from("posts").select("id, text_original, tweet_url, deleted_at").not("deleted_at", "is", null),
      ) as { id: string; text_original: string; tweet_url: string | null; deleted_at: string }[];
      const proofs = unwrap(
        await db.from("permission_proofs").select("id, artist_id, note, deleted_at").not("deleted_at", "is", null),
      ) as { id: string; artist_id: string; note: string | null; deleted_at: string }[];
      const allArtists = unwrap(
        await db.from("artists").select("id, handle, display_name, deleted_at"),
      ) as { id: string; handle: string; display_name: string; deleted_at: string | null }[];
      const handleById = new Map(allArtists.map((a) => [a.id, a.handle]));
      const artists = allArtists.filter((a) => a.deleted_at) as (typeof allArtists[number] & { deleted_at: string })[];
      const items: Item[] = [
        ...posts.map((r) => ({ table: "posts", id: r.id, label: postLabel(r.text_original, r.tweet_url), deletedAt: r.deleted_at })),
        ...proofs.map((r) => ({
          table: "permission_proofs", id: r.id, label: proofLabel(handleById.get(r.artist_id) ?? null, r.note), deletedAt: r.deleted_at,
        })),
        ...artists.map((r) => ({
          table: "artists", id: r.id, label: artistLabel(r.display_name, r.handle), deletedAt: r.deleted_at,
        })),
      ];
      items.sort((a, b) => Date.parse(b.deletedAt) - Date.parse(a.deletedAt));
      return json({ items });
    }

    if (!isTrashTable(body.table)) throw new HttpError(400, "invalid_table", "Loại mục không hợp lệ");
    if (!isUuid(body.id)) throw new HttpError(400, "invalid_id", "Mã mục không hợp lệ");
    const { table, id } = body;

    if (table === "permission_proofs") {
      const proof = unwrap(
        await db.from("permission_proofs").select("artist_id").eq("id", id).not("deleted_at", "is", null).maybeSingle(),
      ) as { artist_id: string } | null;
      if (proof) {
        const artist = unwrap(
          await db.from("artists").select("deleted_at").eq("id", proof.artist_id).maybeSingle(),
        ) as { deleted_at: string | null } | null;
        if (artist?.deleted_at) {
          throw new HttpError(409, "artist_deleted", "Hãy khôi phục artist của minh chứng này trước");
        }
      }
    }
    const rows = unwrap(
      await db.from(table).update({ deleted_at: null }).eq("id", id).not("deleted_at", "is", null).select("id"),
    ) as unknown[];
    if (rows.length === 0) throw new HttpError(404, "not_found", "Không tìm thấy mục trong Thùng rác");
    return json({ ok: true });
  })
);
