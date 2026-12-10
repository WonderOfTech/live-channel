import { json } from "../_shared/http.ts";
import { handle } from "../_shared/server.ts";
import { unwrap } from "../_shared/validate.ts";

const DAY_MS = 24 * 60 * 60 * 1000;

Deno.serve((req) =>
  handle(req, async ({ db }) => {
    const now = Date.now();
    const cutoff = new Date(now - 30 * DAY_MS).toISOString();

    // Posts first (they may reference artists).
    const posts = unwrap(
      await db.from("posts").delete().lt("deleted_at", cutoff).select("id"),
    ) as unknown[];

    // Proofs: remove storage objects first; abort (rows kept) if storage removal fails.
    const oldProofs = unwrap(
      await db.from("permission_proofs").select("id, image_path").lt("deleted_at", cutoff),
    ) as { id: string; image_path: string }[];
    if (oldProofs.length) {
      const rm = await db.storage.from("proofs").remove(oldProofs.map((p) => p.image_path));
      if (rm.error) throw new Error(rm.error.message);
      unwrap(await db.from("permission_proofs").delete().in("id", oldProofs.map((p) => p.id)));
    }

    // Artists: skip any still referenced by posts/proofs (FK); they are retried on the next run.
    const oldArtists = unwrap(
      await db.from("artists").select("id").lt("deleted_at", cutoff),
    ) as { id: string }[];
    let artistsPurged = 0;
    if (oldArtists.length) {
      const ids = oldArtists.map((a) => a.id);
      const usedByPosts = unwrap(await db.from("posts").select("artist_id").in("artist_id", ids)) as { artist_id: string }[];
      const usedByProofs = unwrap(
        await db.from("permission_proofs").select("artist_id").in("artist_id", ids),
      ) as { artist_id: string }[];
      const used = new Set([...usedByPosts, ...usedByProofs].map((r) => r.artist_id));
      const free = ids.filter((id) => !used.has(id));
      if (free.length) {
        unwrap(await db.from("artists").delete().in("id", free));
        artistsPurged = free.length;
      }
    }

    // Housekeeping: passcode failures older than a day are irrelevant to the 15-minute window.
    unwrap(await db.from("passcode_failures").delete().lt("at", new Date(now - DAY_MS).toISOString()));

    return json({ ok: true, purged: { posts: posts.length, proofs: oldProofs.length, artists: artistsPurged } });
  })
);
