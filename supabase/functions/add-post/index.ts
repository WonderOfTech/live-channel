import { errorJson, json } from "../_shared/http.ts";
import { handle } from "../_shared/server.ts";
import { fetchTweet, parseTweetUrl, type TweetData, type TweetMedia } from "../_shared/tweet.ts";
import { TranslateError, translateToVi } from "../_shared/translate.ts";
import { geminiConfig } from "../_shared/db.ts";
import {
  HttpError, MAX_MEDIA, MAX_NAME, MAX_TEXT, cleanText, expectedHandle, isSource, readJsonBody, unwrap,
  wrongSourceMessage,
} from "../_shared/validate.ts";

type Manual = { text: string; media: TweetMedia[] };

function parseManual(v: unknown): Manual | null {
  if (!v || typeof v !== "object") return null;
  const m = v as { text?: unknown; mediaUrls?: unknown };
  const media: TweetMedia[] = [];
  if (Array.isArray(m.mediaUrls)) {
    for (const u of m.mediaUrls.slice(0, MAX_MEDIA)) {
      try {
        const parsed = new URL(String(u).trim());
        if (parsed.protocol === "https:" || parsed.protocol === "http:") {
          media.push({ type: "photo", url: parsed.href, thumb: parsed.href });
        }
      } catch { /* skip invalid url */ }
    }
  }
  return { text: cleanText(m.text, MAX_TEXT), media };
}

Deno.serve((req) =>
  handle(req, async ({ req, db }) => {
    const body = await readJsonBody(req);
    const url = typeof body.url === "string" ? body.url : "";
    if (!isSource(body.source)) throw new HttpError(400, "invalid_source", "Nguồn bài đăng không hợp lệ");
    const source = body.source;
    const parsed = parseTweetUrl(url);
    if (!parsed) throw new HttpError(400, "invalid_url", "Link không phải bài đăng X hợp lệ (cần dạng x.com/tên/status/số)");

    const expected = expectedHandle(source, body.artistHandle);
    if (!expected) throw new HttpError(400, "invalid_artist", "Vui lòng chọn artist hợp lệ");
    let artistId: string | null = null;
    if (source === "artist") {
      const artist = unwrap(
        await db.from("artists").select("id").eq("handle", expected).is("deleted_at", null).maybeSingle(),
      );
      if (!artist) throw new HttpError(404, "artist_not_found", "Không tìm thấy artist này, hãy thêm artist trước");
      artistId = artist.id;
    }
    if (parsed.handle !== expected) throw new HttpError(400, "wrong_source", wrongSourceMessage(expected));

    // Duplicate tweet_id: return the existing post (the unique index also covers trashed rows).
    const findExisting = async () =>
      unwrap(await db.from("posts").select("*").eq("tweet_id", parsed.id).maybeSingle());
    const dupe = await findExisting();
    if (dupe) {
      if (dupe.deleted_at) {
        throw new HttpError(409, "in_trash", "Bài này đang nằm trong Thùng rác, hãy khôi phục thay vì thêm lại");
      }
      return json({ post: dupe });
    }

    let tweet: TweetData | null = null;
    try {
      tweet = await fetchTweet(parsed.handle, parsed.id);
    } catch {
      tweet = null;
    }
    if (tweet && tweet.handle && tweet.handle !== expected) {
      throw new HttpError(400, "wrong_source", wrongSourceMessage(expected));
    }
    if (body.preview === true) {
      // Preview only: nothing is saved or translated.
      if (!tweet) {
        return errorJson(
          "fetch_failed",
          "Không lấy được bài đăng từ X. Bạn có thể nhập tay nội dung và ảnh để lưu bài.",
          502,
        );
      }
      return json({ preview: tweet });
    }
    const manual = parseManual(body.manual);
    if (!tweet && !manual) {
      return errorJson(
        "fetch_failed",
        "Không lấy được bài đăng từ X. Bạn có thể nhập tay nội dung và ảnh để lưu bài.",
        502,
      );
    }
    const text = tweet ? tweet.text : manual!.text;
    const media = tweet ? tweet.media : manual!.media;

    let textVi: string | null = null;
    let status: "done" | "failed" = "done";
    if (text.trim()) {
      try {
        const { apiKey, model } = geminiConfig();
        if (!apiKey) throw new TranslateError("failed", "Thiếu GEMINI_API_KEY");
        textVi = await translateToVi(text, { apiKey, model });
      } catch (e) {
        if (!(e instanceof TranslateError)) console.error(e);
        status = "failed";
      }
    }

    const row = {
      source,
      artist_id: artistId,
      tweet_id: parsed.id,
      tweet_url: tweet?.url ?? `https://x.com/${parsed.handle}/status/${parsed.id}`,
      author_handle: parsed.handle,
      text_original: text,
      text_vi: textVi,
      translation_status: status,
      media,
      posted_at: tweet?.postedAt ?? null,
      added_by: cleanText(body.addedBy, MAX_NAME) || null,
    };
    const ins = await db.from("posts").insert(row).select("*").single();
    if (ins.error) {
      if (ins.error.code === "23505") {
        const again = await findExisting(); // lost a race with a concurrent add
        if (again && !again.deleted_at) return json({ post: again });
      }
      throw new Error(ins.error.message);
    }
    return json({ post: ins.data });
  })
);
