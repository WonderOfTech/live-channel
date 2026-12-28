import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { TweetData } from "../../supabase/functions/_shared/tweet.ts";
import { clearPasscode, getPasscode } from "./passcode";
import { clearWorklogCache } from "./schedule";
import { fetchWithTimeout, withTimeout, WRITE_TIMEOUT_MS, TimeoutError } from "./timeout";

export type Post = {
  id: string;
  source: "uma_jp" | "uma_en" | "artist";
  artistId: string | null;
  tweetId: string | null;
  tweetUrl: string | null;
  authorHandle: string | null;
  textOriginal: string;
  textVi: string | null;
  translationStatus: "pending" | "done" | "failed";
  media: TweetData["media"];
  postedAt: string | null;
  addedBy: string | null;
  createdAt: string;
};

export type Artist = {
  id: string;
  handle: string;
  displayName: string;
  avatarUrl: string | null;
  xUrl: string | null;
  /** Team member who posted this permission. */
  addedBy: string | null;
  proofCount: number;
  lastProofAt: string | null;
};

export const NOT_CONFIGURED = "Chưa cấu hình Supabase";

export class ApiError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.code = code;
  }
}

const env = () => ({
  url: (import.meta.env.VITE_SUPABASE_URL as string | undefined) || "",
  key: (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || "",
});

let client: SupabaseClient | null = null;
let clientKey = "";

function db(): SupabaseClient {
  const { url, key } = env();
  if (!url || !key) throw new ApiError("not_configured", NOT_CONFIGURED);
  if (!client || clientKey !== url + key) {
    client = createClient(url, key, { auth: { persistSession: false } });
    clientKey = url + key;
  }
  return client;
}

export async function callFn<T>(name: string, body: object | FormData): Promise<T> {
  const { url, key } = env();
  if (!url || !key) throw new ApiError("not_configured", NOT_CONFIGURED);
  const headers: Record<string, string> = { apikey: key, Authorization: `Bearer ${key}` };
  const pass = getPasscode();
  if (pass) headers["x-team-passcode"] = pass;
  let payload: BodyInit;
  if (body instanceof FormData) payload = body;
  else {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  let res: Response;
  try {
    res = await fetchWithTimeout(fetch, `${url}/functions/v1/${name}`, { method: "POST", headers, body: payload }, WRITE_TIMEOUT_MS);
  } catch (e) {
    if (e instanceof TimeoutError) throw new ApiError("timeout", "Máy chủ phản hồi quá lâu, thử lại sau");
    throw new ApiError("network", "Không kết nối được máy chủ, thử lại sau");
  }
  let data: any = null;
  try { data = await res.json(); } catch { /* non-JSON body */ }
  if (!res.ok) {
    const code = String(data?.error ?? "unknown");
    if (code === "wrong") clearPasscode();
    throw new ApiError(code, String(data?.message ?? "Có lỗi xảy ra, thử lại sau"));
  }
  return data as T;
}

const safeUrl = (u: unknown): string | null => {
  if (typeof u !== "string") return null;
  try {
    const p = new URL(u).protocol;
    return p === "http:" || p === "https:" ? u : null;
  } catch { return null; }
};

export function mapPost(r: any): Post {
  return {
    id: r.id,
    source: r.source,
    artistId: r.artist_id ?? null,
    tweetId: r.tweet_id ?? null,
    tweetUrl: safeUrl(r.tweet_url),
    authorHandle: r.author_handle ?? null,
    textOriginal: r.text_original ?? "",
    textVi: r.text_vi ?? null,
    translationStatus: r.translation_status,
    media: Array.isArray(r.media)
      ? r.media.filter((m: any) => safeUrl(m?.url)).map((m: any) => ({ ...m, thumb: safeUrl(m.thumb) ?? m.url }))
      : [],
    postedAt: r.posted_at ?? null,
    addedBy: r.added_by ?? null,
    createdAt: r.created_at,
  };
}

function mapArtist(r: any): Artist {
  return {
    id: r.id,
    handle: r.handle,
    displayName: r.display_name,
    avatarUrl: r.avatar_url ?? null,
    xUrl: r.x_url ?? null,
    addedBy: r.added_by ?? null,
    proofCount: Number(r.proof_count ?? 0),
    lastProofAt: r.last_proof_at ?? null,
  };
}

const postTime = (p: Post) => Date.parse(p.postedAt ?? p.createdAt) || 0;

export async function listPosts(source: Post["source"], artistId?: string): Promise<Post[]> {
  let q = db().from("posts").select("*").eq("source", source).is("deleted_at", null);
  if (artistId) q = q.eq("artist_id", artistId);
  const { data, error } = await withTimeout(Promise.resolve(q));
  if (error) throw new ApiError("db", "Không tải được danh sách bài đăng");
  return (data ?? []).map(mapPost).sort((a, b) => postTime(b) - postTime(a));
}

export const ARTISTS_TTL_MS = 60_000;
let artistsCache: { at: number; value: Artist[] } | null = null;
let artistsPromise: Promise<Artist[]> | null = null;

export function invalidateArtistsCache(): void {
  artistsCache = null;
  artistsPromise = null;
}

/** Already-loaded artists, for instant rendering when revisiting Permissions/Wheelspin. */
export function cachedArtists(): Artist[] | null {
  return artistsCache && Date.now() - artistsCache.at < ARTISTS_TTL_MS ? artistsCache.value : null;
}

export async function listArtists(force = false): Promise<Artist[]> {
  if (!force) {
    const hit = cachedArtists();
    if (hit) return hit;
  }
  if (!force && artistsPromise) return artistsPromise;
  artistsPromise = (async () => {
    const { data, error } = await withTimeout(Promise.resolve(db().from("artist_summary").select("*").order("display_name")));
    if (error) throw new ApiError("db", "Không tải được danh sách artist");
    const value = (data ?? []).map(mapArtist);
    artistsCache = { at: Date.now(), value };
    return value;
  })();
  try {
    return await artistsPromise;
  } catch (e) {
    artistsPromise = null;
    throw e;
  }
}

export async function getArtist(handle: string): Promise<Artist | null> {
  const { data, error } = await withTimeout(Promise.resolve(db().from("artist_summary").select("*").eq("handle", handle.toLowerCase()).maybeSingle()));
  if (error) throw new ApiError("db", "Không tải được artist");
  return data ? mapArtist(data) : null;
}

export type Proof = { id: string; note: string | null; uploadedBy: string | null; createdAt: string; url: string };
export type TrashItem = { table: "posts" | "permission_proofs" | "artists"; id: string; label: string; deletedAt: string };

export async function uploadProof(form: FormData): Promise<{ artist: Artist; proofs: Omit<Proof, "url">[] }> {
  const res = await callFn<{ artist: any; proofs: any[] }>("upload-proof", form);
  invalidateArtistsCache();
  return { artist: mapArtist({ ...res.artist, proof_count: res.proofs?.length ?? 0 }), proofs: res.proofs ?? [] };
}

export async function listProofs(handle: string): Promise<Proof[]> {
  const res = await callFn<{ proofs: Proof[] }>("list-proofs", { handle });
  return (res.proofs ?? []).filter((p) => safeUrl(p.url));
}

export async function upsertArtist(url: string, displayName?: string, addedBy?: string): Promise<Artist> {
  const res = await callFn<{ artist: any }>("upsert-artist", { url, displayName, addedBy });
  invalidateArtistsCache();
  return mapArtist(res.artist);
}

export async function editArtist(id: string, displayName: string, addedBy: string): Promise<void> {
  await callFn("edit-permission", { table: "artists", id, displayName, addedBy });
  invalidateArtistsCache();
}

export async function editProof(id: string, note: string, uploadedBy: string): Promise<void> {
  await callFn("edit-permission", { table: "permission_proofs", id, note, uploadedBy });
}

export type ShiftRequest = { tab: string; day: number; slot: string; name: string };

/** Writes `name` into the empty worklog cell (tab, day, slot) of the Google Sheet. */
export async function registerShift(body: ShiftRequest): Promise<void> {
  await callFn("register-shift", body);
  clearWorklogCache();
}

export async function listTrash(): Promise<TrashItem[]> {
  const res = await callFn<{ items: TrashItem[] }>("restore-item", { list: true });
  return res.items ?? [];
}

export async function restoreItem(table: TrashItem["table"], id: string): Promise<void> {
  await callFn("restore-item", { table, id });
  if (table === "artists") invalidateArtistsCache();
}

export async function deleteItem(table: TrashItem["table"], id: string): Promise<void> {
  await callFn("delete-item", { table, id });
  if (table === "artists" || table === "permission_proofs") invalidateArtistsCache();
}

export type AddPostBody = {
  url: string;
  source: Post["source"];
  artistHandle?: string;
  addedBy?: string;
  manual?: { text: string; mediaUrls: string[] };
};

export type PostPreview = Omit<TweetData, "media"> & { media: TweetData["media"] };

/** Fetches the tweet without saving. Returns an existing post instead when the tweet was already saved. */
export async function previewPost(body: Omit<AddPostBody, "manual">): Promise<{ preview?: PostPreview; post?: Post }> {
  const res = await callFn<{ preview?: any; post?: unknown }>("add-post", { ...body, preview: true });
  if (res.post) return { post: mapPost(res.post) };
  const t = res.preview;
  const media = Array.isArray(t?.media)
    ? t.media.filter((m: any) => safeUrl(m?.url)).map((m: any) => ({ ...m, thumb: safeUrl(m.thumb) ?? m.url }))
    : [];
  return { preview: { ...t, media } };
}

export async function addPost(body: AddPostBody): Promise<Post> {
  const res = await callFn<{ post: unknown }>("add-post", body);
  return mapPost(res.post);
}
