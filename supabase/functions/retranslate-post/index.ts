import { errorJson, json } from "../_shared/http.ts";
import { handle } from "../_shared/server.ts";
import { TranslateError, translateToVi } from "../_shared/translate.ts";
import { geminiConfig } from "../_shared/db.ts";
import { HttpError, MAX_TEXT, cleanText, isUuid, readJsonBody, unwrap } from "../_shared/validate.ts";

Deno.serve((req) =>
  handle(req, async ({ req, db }) => {
    const body = await readJsonBody(req);
    if (!isUuid(body.id)) throw new HttpError(400, "invalid_id", "Mã bài đăng không hợp lệ");
    const post = unwrap(await db.from("posts").select("*").eq("id", body.id).is("deleted_at", null).maybeSingle());
    if (!post) throw new HttpError(404, "not_found", "Không tìm thấy bài đăng");

    const update = async (patch: Record<string, unknown>) =>
      unwrap(await db.from("posts").update(patch).eq("id", post.id).select("*").single());

    if (body.textVi !== undefined && body.textVi !== null) {
      const textVi = cleanText(body.textVi, MAX_TEXT);
      if (!textVi) throw new HttpError(400, "empty_text", "Bản dịch không được để trống");
      return json({ post: await update({ text_vi: textVi, translation_status: "done" }) });
    }

    if (!String(post.text_original ?? "").trim()) {
      return json({ post: await update({ text_vi: null, translation_status: "done" }) });
    }
    try {
      const { apiKey, model } = geminiConfig();
      if (!apiKey) throw new TranslateError("failed", "Thiếu GEMINI_API_KEY");
      const textVi = await translateToVi(post.text_original, { apiKey, model });
      return json({ post: await update({ text_vi: textVi, translation_status: "done" }) });
    } catch (e) {
      if (!(e instanceof TranslateError)) throw e;
      await update({ translation_status: "failed" });
      return e.code === "quota"
        ? errorJson("translate_quota", "Gemini đã hết lượt miễn phí, thử lại sau hoặc sửa bản dịch bằng tay", 429)
        : errorJson("translate_failed", "Không dịch được lúc này, thử lại sau hoặc sửa bản dịch bằng tay", 502);
    }
  })
);
