// Web-standard only. All translation logic lives here (swap provider by editing this file).
export class TranslateError extends Error {
  constructor(public code: "quota" | "failed", message?: string) {
    super(message ?? code);
    this.name = "TranslateError";
  }
}

export const DEFAULT_MODEL = "gemini-2.5-flash";

export function buildPrompt(text: string): string {
  return `Dịch bài đăng X sau sang tiếng Việt tự nhiên, giọng thân thiện như fanpage. Giữ nguyên tên nhân vật Uma Musume theo tên tiếng Anh phổ biến trong cộng đồng, giữ nguyên hashtag, emoji, link. Chỉ trả về bản dịch, không giải thích.\n\n---\n${text}`;
}

export async function translateToVi(
  text: string,
  opts: { apiKey: string; model?: string; fetchFn?: typeof fetch },
): Promise<string> {
  if (!text || !text.trim()) return "";
  const fetchFn = opts.fetchFn ?? fetch;
  const model = opts.model || DEFAULT_MODEL;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  let res: Response;
  try {
    res = await fetchFn(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": opts.apiKey },
      body: JSON.stringify({ contents: [{ parts: [{ text: buildPrompt(text) }] }] }),
    });
  } catch {
    throw new TranslateError("failed", "Không gọi được Gemini");
  }
  if (res.status === 429) throw new TranslateError("quota", "Gemini hết lượt miễn phí");
  if (!res.ok) throw new TranslateError("failed", `Gemini lỗi HTTP ${res.status}`);
  let data: any;
  try {
    data = await res.json();
  } catch {
    throw new TranslateError("failed", "Gemini trả về dữ liệu không hợp lệ");
  }
  const out = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof out !== "string" || !out.trim()) throw new TranslateError("failed", "Gemini không trả về bản dịch");
  return out.trim();
}
