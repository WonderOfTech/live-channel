import { json } from "../_shared/http.ts";
import { handle } from "../_shared/server.ts";
import { upsertArtist } from "../_shared/artists.ts";
import { readJsonBody } from "../_shared/validate.ts";

Deno.serve((req) =>
  handle(req, async ({ req, db }) => {
    const body = await readJsonBody(req);
    const artist = await upsertArtist(db, body.url, body.displayName, body.addedBy);
    return json({ artist });
  })
);
