// Web-standard only; also imported (type-only) by the frontend.
export type TweetMedia = { type: "photo" | "video" | "gif"; url: string; thumb: string };
export type TweetData = {
  id: string;
  handle: string;
  authorName: string;
  text: string;
  postedAt: string;
  media: TweetMedia[];
  url: string;
};

const TWEET_HOSTS = new Set(["x.com", "twitter.com", "mobile.x.com", "mobile.twitter.com", "fxtwitter.com", "vxtwitter.com", "www.x.com", "www.twitter.com"]);
const RESERVED = new Set(["home", "i", "search", "explore", "intent", "share", "login", "settings", "notifications", "messages", "compose"]);

function parseUrl(url: string): URL | null {
  try {
    const u = new URL(url.trim());
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return TWEET_HOSTS.has(u.hostname.toLowerCase()) ? u : null;
  } catch {
    return null;
  }
}

export function parseTweetUrl(url: string): { handle: string; id: string } | null {
  const u = parseUrl(url);
  if (!u) return null;
  const m = u.pathname.match(/^\/([A-Za-z0-9_]{1,15})\/status\/(\d+)(?:\/.*)?$/);
  if (!m) return null;
  const handle = m[1].toLowerCase();
  if (RESERVED.has(handle)) return null;
  return { handle, id: m[2] };
}

export function parseProfileUrl(url: string): string | null {
  const u = parseUrl(url);
  if (!u) return null;
  const m = u.pathname.match(/^\/([A-Za-z0-9_]{1,15})\/?$/);
  if (!m) return null;
  const handle = m[1].toLowerCase();
  return RESERVED.has(handle) ? null : handle;
}

const asRec = (v: unknown): Record<string, any> | null =>
  v && typeof v === "object" ? (v as Record<string, any>) : null;

export function mapFxTweet(json: unknown): TweetData {
  const root = asRec(json);
  if (!root) throw new Error("FxTwitter trả về dữ liệu không hợp lệ");
  if (root.code !== 200) throw new Error(`FxTwitter lỗi ${root.code ?? "?"}: ${root.message ?? "không rõ"}`);
  const t = asRec(root.tweet);
  if (!t) throw new Error("FxTwitter không trả về bài đăng");
  const author = asRec(t.author) ?? {};
  const media: TweetMedia[] = [];
  const m = asRec(t.media);
  for (const p of (m?.photos as any[]) ?? []) {
    if (p?.url) media.push({ type: "photo", url: p.url, thumb: p.url });
  }
  for (const v of (m?.videos as any[]) ?? []) {
    if (v?.url) media.push({ type: v.type === "gif" ? "gif" : "video", url: v.url, thumb: v.thumbnail_url ?? v.url });
  }
  let ms = Number.NaN;
  if (t.created_timestamp != null && t.created_timestamp !== "") ms = Number(t.created_timestamp) * 1000;
  if (!Number.isFinite(ms) && typeof t.created_at === "string") ms = Date.parse(t.created_at);
  if (!Number.isFinite(ms)) throw new Error("FxTwitter không trả về thời gian đăng bài");
  const handle = String(author.screen_name ?? "").toLowerCase();
  return {
    id: String(t.id),
    handle,
    authorName: String(author.name ?? author.screen_name ?? ""),
    text: typeof t.text === "string" ? t.text : "",
    postedAt: new Date(ms).toISOString(),
    media,
    url: String(t.url ?? `https://x.com/${handle}/status/${t.id}`),
  };
}

async function getJson(url: string, fetchFn: typeof fetch): Promise<unknown> {
  const res = await fetchFn(url);
  if (!res.ok) throw new Error(`FxTwitter lỗi HTTP ${res.status}`);
  return await res.json();
}

const HANDLE_RE = /^[A-Za-z0-9_]{1,15}$/;
function assertHandle(handle: string) {
  if (!HANDLE_RE.test(handle)) throw new Error("Tên tài khoản X không hợp lệ");
}

export async function fetchTweet(handle: string, id: string, fetchFn: typeof fetch = fetch): Promise<TweetData> {
  assertHandle(handle);
  if (!/^\d+$/.test(id)) throw new Error("ID bài đăng X không hợp lệ");
  return mapFxTweet(await getJson(`https://api.fxtwitter.com/${handle}/status/${id}`, fetchFn));
}

export async function fetchProfile(
  handle: string,
  fetchFn: typeof fetch = fetch,
): Promise<{ handle: string; displayName: string; avatarUrl: string }> {
  assertHandle(handle);
  const root = asRec(await getJson(`https://api.fxtwitter.com/${handle}`, fetchFn));
  const user = asRec(root?.user);
  if (!root || root.code !== 200 || !user) throw new Error(`FxTwitter không tìm thấy @${handle}`);
  return {
    handle: String(user.screen_name ?? handle).toLowerCase(),
    displayName: String(user.name ?? user.screen_name ?? handle),
    avatarUrl: String(user.avatar_url ?? ""),
  };
}
