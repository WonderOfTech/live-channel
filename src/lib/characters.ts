// Types + loaders shared by the scraper (Node) and the UI (browser).
// Keep this file free of Node-only imports and of module-load-time access to import.meta.env.
import { fetchWithTimeout } from "./timeout";

export type SourceName = "official" | "tools" | "wiki" | "fandom";

export type Character = {
  slug: string;
  nameEn: string;
  nameJp?: string;
  image: string;
  voiceActor?: string;
  birthday?: string;
  height?: string;
  threeSizes?: string;
  dorm?: string;
  schoolClass?: string;
  year?: string;
  profile?: string;
  sources: { name: SourceName; url: string }[];
};

export type ClassGroup = { year: string; className: string; members: string[] };

/** "Special Week" -> "special-week" */
export function slugify(nameEn: string): string {
  return nameEn
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Matching key across sources: case, spaces and punctuation are ignored. */
export function normalizeName(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

function baseUrl(): string {
  // import.meta.env is undefined when run by Node (tsx); read lazily with a fallback.
  return import.meta.env?.BASE_URL ?? "/";
}

async function loadJson<T>(file: string): Promise<T> {
  const res = await fetchWithTimeout(fetch, `${baseUrl()}data/${file}`);
  if (!res.ok) throw new Error(`Không tải được ${file} (${res.status})`);
  return (await res.json()) as T;
}

/** Static scrape output changes at most weekly; cache it for the session. */
export const STATIC_DATA_TTL_MS = 5 * 60_000;
type CacheEntry<T> = { at: number; promise: Promise<T>; value?: T };
const cache = new Map<string, CacheEntry<unknown>>();

function loadCached<T>(file: string, force = false): Promise<T> {
  const hit = cache.get(file) as CacheEntry<T> | undefined;
  if (!force && hit && Date.now() - hit.at < STATIC_DATA_TTL_MS) return hit.promise;
  const entry: CacheEntry<T> = { at: Date.now(), promise: loadJson<T>(file) };
  cache.set(file, entry as CacheEntry<unknown>);
  entry.promise.then(
    (v) => { entry.value = v; },
    () => { if (cache.get(file) === (entry as CacheEntry<unknown>)) cache.delete(file); },
  );
  return entry.promise;
}

/** Already-loaded characters, for instant rendering when revisiting a page. */
export function cachedCharacters(): Character[] | null {
  const hit = cache.get("characters.json") as CacheEntry<Character[]> | undefined;
  return hit && Date.now() - hit.at < STATIC_DATA_TTL_MS ? hit.value ?? null : null;
}

export function loadCharacters(force = false): Promise<Character[]> {
  return loadCached<Character[]>("characters.json", force);
}

export function loadClasses(force = false): Promise<ClassGroup[]> {
  return loadCached<ClassGroup[]>("classes.json", force);
}

/** Test hook / manual invalidation. */
export function clearStaticDataCache(): void {
  cache.clear();
}
