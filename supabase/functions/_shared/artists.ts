// Deno-only (type-imports db.ts). Shared by upsert-artist and upload-proof.
import type { ServiceClient } from "./db.ts";
import { fetchProfile, parseProfileUrl, parseTweetUrl } from "./tweet.ts";
import { HttpError, MAX_NAME, cleanText, unwrap } from "./validate.ts";

// deno-lint-ignore no-explicit-any
export type ArtistRow = Record<string, any>;

export function handleFromArtistUrl(url: unknown): string {
  const handle = typeof url === "string" ? (parseProfileUrl(url) ?? parseTweetUrl(url)?.handle ?? null) : null;
  if (!handle) {
    throw new HttpError(400, "invalid_url", "Link không phải trang cá nhân X hợp lệ (ví dụ https://x.com/tên_tài_khoản)");
  }
  return handle;
}

/** Create the artist (profile via FxTwitter, falling back to handle as name) or update the existing one. */
export async function upsertArtist(
  db: ServiceClient,
  url: unknown,
  displayName?: unknown,
  addedBy?: unknown,
  fetchFn: typeof fetch = fetch,
): Promise<ArtistRow> {
  const handle = handleFromArtistUrl(url);
  const name = cleanText(displayName, MAX_NAME);
  const poster = cleanText(addedBy, MAX_NAME);
  const existing = unwrap(await db.from("artists").select("*").eq("handle", handle).maybeSingle()) as ArtistRow | null;

  let profile: { displayName: string; avatarUrl: string } | null = null;
  if (!existing || !existing.avatar_url) {
    try {
      profile = await fetchProfile(handle, fetchFn);
    } catch {
      profile = null; // FxTwitter unavailable: continue with handle as name
    }
  }

  if (existing) {
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString(), deleted_at: null };
    if (name) patch.display_name = name;
    if (poster && !existing.added_by) patch.added_by = poster; // keep the original poster
    if (!existing.avatar_url && profile?.avatarUrl) patch.avatar_url = profile.avatarUrl;
    return unwrap(await db.from("artists").update(patch).eq("id", existing.id).select("*").single()) as ArtistRow;
  }
  const row = {
    handle,
    display_name: name || profile?.displayName || handle,
    avatar_url: profile?.avatarUrl || null,
    added_by: poster || null,
    x_url: `https://x.com/${handle}`,
  };
  return unwrap(await db.from("artists").insert(row).select("*").single()) as ArtistRow;
}
