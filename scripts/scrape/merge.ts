import { normalizeName, slugify, type Character, type SourceName } from "../../src/lib/characters";
import type { Scraped } from "./types";

export const PRIORITY: SourceName[] = ["official", "tools", "wiki", "fandom"]; // official > tools > wiki > fandom

const FIELDS = ["nameEn", "nameJp", "image", "voiceActor", "birthday", "height", "threeSizes", "dorm", "schoolClass", "year", "profile"] as const;

type Group = {
  keys: Set<string>;
  layers: Map<SourceName, Scraped>;
  prev?: Character;
  prevSlot?: SourceName;
};

function keysOf(e: { key?: string; nameEn?: string }): string[] {
  return [e.key, e.nameEn].filter((v): v is string => !!v).map(normalizeName).filter(Boolean);
}

export function merge(perSource: Record<SourceName, Scraped[]>, previous: Character[]): Character[] {
  const failed = PRIORITY.filter((s) => !perSource[s] || perSource[s].length === 0);
  const groups: Group[] = [];
  const index = new Map<string, Group>();

  const find = (keys: string[]) => keys.map((k) => index.get(k)).find(Boolean);
  const register = (g: Group, keys: string[]) =>
    keys.forEach((k) => {
      g.keys.add(k);
      if (!index.has(k)) index.set(k, g);
    });

  for (const source of PRIORITY) {
    for (const entry of perSource[source] ?? []) {
      const keys = keysOf(entry);
      if (!keys.length) continue;
      let g = find(keys);
      if (!g) {
        g = { keys: new Set(), layers: new Map() };
        groups.push(g);
      }
      register(g, keys);
      const existing = g.layers.get(source);
      // first entry of a source wins; later duplicates only fill gaps
      g.layers.set(source, existing ? { ...entry, ...existing } : entry);
    }
  }

  // Previous data stands in for sources that failed this run (at the priority slot of the best failed source).
  for (const p of previous) {
    const failedHere = p.sources.map((s) => s.name).filter((n) => failed.includes(n));
    if (!failedHere.length) continue; // every source of this character answered: the fresh data is authoritative
    const keys = keysOf({ key: p.slug, nameEn: p.nameEn });
    let g = find(keys);
    if (!g) {
      g = { keys: new Set(), layers: new Map() };
      groups.push(g);
    }
    register(g, keys);
    g.prev = p;
    g.prevSlot = PRIORITY.find((s) => failedHere.includes(s));
  }

  const result: Character[] = [];
  for (const g of groups) {
    const ordered: Partial<Character>[] = [];
    for (const s of PRIORITY) {
      const layer = g.layers.get(s);
      if (layer) ordered.push(layer);
      if (g.prev && g.prevSlot === s) ordered.push(g.prev);
    }
    const out: Partial<Character> = {};
    for (const f of FIELDS) {
      const hit = ordered.find((l) => l[f] !== undefined && l[f] !== "");
      if (hit) (out as Record<string, unknown>)[f] = hit[f];
    }
    if (!out.nameEn || !out.image) continue; // shown only with an English name and an image
    const sources: Character["sources"] = [];
    for (const s of PRIORITY) {
      const fresh = g.layers.get(s)?.sources?.find((x) => x.name === s);
      const old = failed.includes(s) ? g.prev?.sources.find((x) => x.name === s) : undefined;
      const pick = fresh ?? old;
      if (pick) sources.push(pick);
    }
    const slug = slugify(out.nameEn);
    if (!slug) continue;
    result.push({ ...(out as Required<Pick<Character, "nameEn" | "image">>), slug, sources } as Character);
  }
  return result.sort((a, b) => a.nameEn.localeCompare(b.nameEn, "en"));
}
