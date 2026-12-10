// Types + loaders shared by the scraper (Node) and the UI (browser).
// Keep this file free of Node-only imports and of module-load-time access to import.meta.env.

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
  const res = await fetch(`${baseUrl()}data/${file}`);
  if (!res.ok) throw new Error(`Không tải được ${file} (${res.status})`);
  return (await res.json()) as T;
}

export function loadCharacters(): Promise<Character[]> {
  return loadJson<Character[]>("characters.json");
}

export function loadClasses(): Promise<ClassGroup[]> {
  return loadJson<ClassGroup[]>("classes.json");
}
