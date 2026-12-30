// Official-site news (umamusume.jp / umamusume.com), fetched server-side by
// scripts/news into public/data/official-news.json and read by the UI.
// Shared by Node (script) and browser (UI): no Node-only imports here.
import { fetchWithTimeout } from "./timeout";

export type OfficialNewsSource = "uma_jp" | "uma_en";

export type OfficialNewsItem = {
  id: string;
  source: OfficialNewsSource;
  title: string;
  category?: string;
  publishedAt: string; // ISO 8601 UTC
  url: string;
  imageUrl?: string;
};

export type OfficialNewsFile = {
  fetchedAt: string;
  sources: Partial<Record<OfficialNewsSource, { fetchedAt: string; count: number }>>;
  items: OfficialNewsItem[];
};

export const OFFICIAL_NEWS_LIMIT = 20;

const CATEGORY_LABELS: Record<number, string> = { 1: "Game", 3: "Media" };

/**
 * Normalize a pr_info_index payload (the JSON API both official sites use).
 * JP post_at is Japan time (UTC+9); EN post_at is UTC (the EN site labels it UTC).
 */
export function normalizePrInfo(payload: unknown, source: OfficialNewsSource): OfficialNewsItem[] {
  const list = (payload as { information_list?: unknown })?.information_list;
  if (!Array.isArray(list)) throw new Error("Phản hồi tin chính thức không có information_list");
  const offset = source === "uma_jp" ? "+09:00" : "Z";
  const items: OfficialNewsItem[] = [];
  const seen = new Set<string>();
  for (const raw of list) {
    const r = raw as Record<string, unknown>;
    const announceId = r.announce_id;
    const title = typeof r.title === "string" ? r.title.trim() : "";
    const postAt = typeof r.post_at === "string" ? r.post_at.trim() : "";
    if ((typeof announceId !== "number" && typeof announceId !== "string") || !title || !postAt) continue;
    const id = `${source}-${announceId}`;
    if (seen.has(id)) continue;
    const published = new Date(`${postAt.replace(" ", "T")}${offset}`);
    if (Number.isNaN(published.getTime())) continue;
    seen.add(id);
    const image = typeof r.image === "string" && r.image ? r.image : typeof r.og_image === "string" && r.og_image ? r.og_image : undefined;
    items.push({
      id,
      source,
      title,
      category: typeof r.announce_label === "number" ? CATEGORY_LABELS[r.announce_label] : undefined,
      publishedAt: published.toISOString(),
      url: source === "uma_jp"
        ? `https://umamusume.jp/news/detail?id=${announceId}`
        : `https://umamusume.com/news/${announceId}/`,
      imageUrl: image,
    });
  }
  return items
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    .slice(0, OFFICIAL_NEWS_LIMIT);
}

/**
 * Merge fresh items per source into the previous file. A source that failed
 * or returned nothing keeps its previous items (never overwritten with empty),
 * mirroring the Scrape shrink guard. Returns the file plus which sources were kept stale.
 */
export function mergeOfficialNews(
  previous: OfficialNewsFile | null,
  fresh: Partial<Record<OfficialNewsSource, OfficialNewsItem[]>>,
  now: Date,
): { file: OfficialNewsFile; stale: OfficialNewsSource[]; updated: OfficialNewsSource[] } {
  const stale: OfficialNewsSource[] = [];
  const updated: OfficialNewsSource[] = [];
  const items: OfficialNewsItem[] = [];
  const sources: OfficialNewsFile["sources"] = {};
  for (const source of ["uma_jp", "uma_en"] as const) {
    const freshItems = fresh[source];
    if (freshItems && freshItems.length > 0) {
      updated.push(source);
      items.push(...freshItems);
      sources[source] = { fetchedAt: now.toISOString(), count: freshItems.length };
    } else {
      const prevItems = previous?.items.filter((i) => i.source === source) ?? [];
      if (prevItems.length > 0) stale.push(source);
      items.push(...prevItems);
      if (previous?.sources[source]) sources[source] = previous.sources[source];
    }
  }
  items.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  return {
    file: { fetchedAt: updated.length ? now.toISOString() : previous?.fetchedAt ?? now.toISOString(), sources, items },
    stale,
    updated,
  };
}

// --- UI loader: session cache + timeout, same pattern as characters.ts ---
const TTL_MS = 5 * 60_000;
let cache: { at: number; promise: Promise<OfficialNewsFile>; value?: OfficialNewsFile } | null = null;

export function cachedOfficialNews(): OfficialNewsFile | null {
  return cache && Date.now() - cache.at < TTL_MS ? cache.value ?? null : null;
}

export function loadOfficialNews(force = false): Promise<OfficialNewsFile> {
  if (!force && cache && Date.now() - cache.at < TTL_MS) return cache.promise;
  const base = import.meta.env?.BASE_URL ?? "/";
  const entry: NonNullable<typeof cache> = {
    at: Date.now(),
    promise: (async () => {
      const res = await fetchWithTimeout(fetch, `${base}data/official-news.json`);
      if (!res.ok) throw new Error(`Không tải được official-news.json (${res.status})`);
      return (await res.json()) as OfficialNewsFile;
    })(),
  };
  cache = entry;
  entry.promise.then(
    (v) => { entry.value = v; },
    () => { if (cache === entry) cache = null; },
  );
  return entry.promise;
}

export function clearOfficialNewsCache(): void {
  cache = null;
}

/** "26/12/2026 20:36" in Vietnam time. */
export function formatNewsDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Ho_Chi_Minh",
  }).format(d);
}
