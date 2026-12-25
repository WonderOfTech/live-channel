import { json } from "../_shared/http.ts";
import { handle } from "../_shared/server.ts";
import { upsertArtist } from "../_shared/artists.ts";
import {
  HttpError, MAX_FILES, MAX_FILE_BYTES, MAX_NAME, MAX_NOTE, cleanText, detectImage, unwrap,
} from "../_shared/validate.ts";

const BUCKET = "proofs";

Deno.serve((req) =>
  handle(req, async ({ req, db }) => {
    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      throw new HttpError(400, "invalid_body", "Dữ liệu gửi lên không hợp lệ");
    }
    const entries = [...form.getAll("files"), ...form.getAll("files[]")];
    const files = entries.filter((f): f is File => typeof f !== "string");
    if (files.length === 0) throw new HttpError(400, "no_files", "Vui lòng chọn ít nhất một ảnh");
    if (files.length > MAX_FILES) {
      throw new HttpError(400, "too_many_files", `Chỉ được tải tối đa ${MAX_FILES} ảnh mỗi lần`);
    }
    const note = cleanText(form.get("note"), MAX_NOTE) || null;
    const uploadedBy = cleanText(form.get("uploadedBy"), MAX_NAME) || null;

    // Validate every file (size + magic bytes) before touching the db or storage.
    const prepared: { bytes: Uint8Array; ext: string; mime: string }[] = [];
    for (const f of files) {
      const fname = f.name.slice(0, 60);
      if (f.size > MAX_FILE_BYTES) {
        throw new HttpError(400, "file_too_large", `Ảnh "${fname}" quá lớn (tối đa 5MB)`);
      }
      const bytes = new Uint8Array(await f.arrayBuffer());
      if (bytes.length > MAX_FILE_BYTES) {
        throw new HttpError(400, "file_too_large", `Ảnh "${fname}" quá lớn (tối đa 5MB)`);
      }
      const kind = detectImage(bytes);
      if (!kind) throw new HttpError(400, "invalid_file_type", `"${fname}" không phải ảnh JPG, PNG hoặc WebP`);
      prepared.push({ bytes, ext: kind.ext, mime: kind.mime });
    }

    const artist = await upsertArtist(db, form.get("artistUrl"), undefined, uploadedBy);

    const uploaded: string[] = [];
    const cleanup = async () => {
      if (uploaded.length) await db.storage.from(BUCKET).remove(uploaded).catch(() => {});
    };
    try {
      for (const p of prepared) {
        const path = `${artist.handle}/${crypto.randomUUID()}.${p.ext}`;
        const up = await db.storage.from(BUCKET).upload(path, p.bytes, { contentType: p.mime, upsert: false });
        if (up.error) throw new Error(up.error.message);
        uploaded.push(path);
      }
      const rows = uploaded.map((image_path) => ({ artist_id: artist.id, image_path, note, uploaded_by: uploadedBy }));
      const inserted = unwrap(await db.from("permission_proofs").insert(rows).select("id, note, uploaded_by, created_at"));
      const proofs = (inserted as { id: string; note: string | null; uploaded_by: string | null; created_at: string }[]).map(
        (r) => ({ id: r.id, note: r.note, uploadedBy: r.uploaded_by, createdAt: r.created_at }),
      );
      return json({ artist, proofs });
    } catch (e) {
      await cleanup();
      throw e;
    }
  })
);
