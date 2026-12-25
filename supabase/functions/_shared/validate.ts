// Pure helpers (web-standard only) shared by the edge function handlers.
export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public extra: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = "HttpError";
  }
}

// Whitelist of tables that support soft delete. Never interpolate anything else into a query.
export const TRASH_TABLES = ["posts", "permission_proofs", "artists"] as const;
export type TrashTable = (typeof TRASH_TABLES)[number];
export function isTrashTable(v: unknown): v is TrashTable {
  return typeof v === "string" && (TRASH_TABLES as readonly string[]).includes(v);
}

export const SOURCES = ["uma_jp", "uma_en", "artist"] as const;
export type Source = (typeof SOURCES)[number];
export function isSource(v: unknown): v is Source {
  return typeof v === "string" && (SOURCES as readonly string[]).includes(v);
}

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_FILES = 10;
export const MAX_NOTE = 1000;
export const MAX_NAME = 50;
export const MAX_TEXT = 10000;
export const MAX_MEDIA = 10;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(v: unknown): v is string {
  return typeof v === "string" && UUID_RE.test(v);
}

/** Trimmed string capped at `max` chars; "" when not a string. */
export function cleanText(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

const HANDLE_RE = /^[A-Za-z0-9_]{1,15}$/;
/** "@Foo" -> "foo"; null when not a valid X handle. */
export function normalizeHandle(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const h = v.trim().replace(/^@/, "");
  return HANDLE_RE.test(h) ? h.toLowerCase() : null;
}

export function expectedHandle(source: Source, artistHandle?: unknown): string | null {
  if (source === "uma_jp") return "uma_musu";
  if (source === "uma_en") return "umamusume_eng";
  return normalizeHandle(artistHandle);
}

export const wrongSourceMessage = (expected: string) => `Link này không thuộc tài khoản @${expected}`;

export async function readJsonBody(req: Request): Promise<Record<string, unknown>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new HttpError(400, "invalid_body", "Dữ liệu gửi lên không hợp lệ");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "invalid_body", "Dữ liệu gửi lên không hợp lệ");
  }
  return body as Record<string, unknown>;
}

/** Detect image type from magic bytes (JPEG, PNG, WebP); null otherwise. */
export function detectImage(b: Uint8Array): { ext: "jpg" | "png" | "webp"; mime: string } | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (b.length >= 4 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    return { ext: "png", mime: "image/png" };
  }
  if (
    b.length >= 12 &&
    b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50
  ) {
    return { ext: "webp", mime: "image/webp" };
  }
  return null;
}

/** Whitelisted column patch for the edit-permission function. Never copy other body fields. */
export function permissionPatch(table: unknown, body: Record<string, unknown>): Record<string, string | null> {
  if (table === "artists") {
    const name = cleanText(body.displayName, MAX_NAME);
    if (!name) throw new HttpError(400, "invalid_name", "Tên hiển thị không được để trống");
    return { display_name: name, added_by: cleanText(body.addedBy, MAX_NAME) || null };
  }
  if (table === "permission_proofs") {
    return {
      note: cleanText(body.note, MAX_NOTE) || null,
      uploaded_by: cleanText(body.uploadedBy, MAX_NAME) || null,
    };
  }
  throw new HttpError(400, "invalid_table", "Loại mục không hợp lệ");
}

export function postLabel(text: string | null, url: string | null): string {
  const t = (text ?? "").trim().replace(/\s+/g, " ");
  if (t) return t.length > 60 ? `${t.slice(0, 60)}…` : t;
  return url ?? "(Bài đăng)";
}
export const proofLabel = (handle: string | null, note: string | null) =>
  `@${handle ?? "?"}${note && note.trim() ? ` — ${note.trim().slice(0, 60)}` : ""}`;
export const artistLabel = (displayName: string, handle: string) =>
  displayName && displayName !== handle ? `${displayName} (@${handle})` : `@${handle}`;

/** Throw on a supabase-js `{ data, error }` result, else return data. */
export function unwrap<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}
