import { normalizeName, slugify, type Character, type SourceName } from "../../src/lib/characters";
import type { Scraped } from "./types";

export const PRIORITY: SourceName[] = ["official", "tools", "wiki", "fandom"]; // official > tools > wiki > fandom

const FIELDS = ["nameEn", "nameJp", "image", "voiceActor", "birthday", "height", "threeSizes", "dorm", "schoolClass", "year", "profile"] as const;

type Group = {
  keys: Set<string>;
  layers: Map<SourceName, Scraped>;
  rescued?: boolean; // kept from the previous file because its official/tools source failed
};

function keysOf(e: { key?: string; nameEn?: string }): string[] {
  return [e.key, e.nameEn].filter((v): v is string => !!v).map(normalizeName).filter(Boolean);
}

export type MergeOptions = {
  /** Accept a smaller result deliberately; disables previous-data rescue. */
  allowShrink?: boolean;
  /** A source returning less than this fraction of its previous count is treated as failed. */
  minSourceRatio?: number;
};

export const DEFAULT_MIN_SOURCE_RATIO = 0.8;

/** How many previous characters were attributed to each source. */
export function previousSourceCounts(previous: Character[]): Record<SourceName, number> {
  const counts = Object.fromEntries(PRIORITY.map((s) => [s, 0])) as Record<SourceName, number>;
  for (const p of previous) {
    for (const s of new Set(p.sources.map((x) => x.name))) {
      if (s in counts) counts[s]++;
    }
  }
  return counts;
}

/**
 * Sources that returned nothing, or suspiciously little compared with the previous file.
 * A bot-wall/partial response must not silently delete the characters it omitted.
 */
export function failedSources(
  perSource: Record<SourceName, Scraped[]>,
  previous: Character[],
  options: MergeOptions = {},
): SourceName[] {
  if (options.allowShrink) return [];
  const minRatio = options.minSourceRatio ?? DEFAULT_MIN_SOURCE_RATIO;
  const previousCounts = previousSourceCounts(previous);
  return PRIORITY.filter((s) => {
    const fresh = perSource[s]?.length ?? 0;
    const before = previousCounts[s];
    return fresh === 0 || (before > 0 && fresh < before * minRatio);
  });
}

export function merge(
  perSource: Record<SourceName, Scraped[]>,
  previous: Character[],
  options: MergeOptions = {},
): Character[] {
  const failed = failedSources(perSource, previous, options);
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

  // Previous records only matter for (a) characters whose official/tools source failed this run and (b) filling
  // fields that no fresh source provided. Fresh data from a healthy source always wins.
  const FALLBACK_SOURCES: SourceName[] = ["official", "tools"];
  for (const p of previous) {
    const keys = keysOf({ key: p.slug, nameEn: p.nameEn });
    const lostToFailure = p.sources.some((s) => FALLBACK_SOURCES.includes(s.name) && failed.includes(s.name));
    const existing = find(keys);
    if (existing) {
      // Still found, but only via wiki/fandom: the playable filter below would drop it although the official/tools
      // source that made it playable just failed this run. Keep it, like a character no source found at all.
      if (lostToFailure && !existing.layers.has("official") && !existing.layers.has("tools")) existing.rescued = true;
      continue;
    }
    if (!lostToFailure) continue; // its sources answered without it (or it was never official/tools): drop
    const g: Group = { keys: new Set(), layers: new Map(), rescued: true };
    groups.push(g);
    register(g, keys);
  }

  const result: Character[] = [];
  for (const g of groups) {
    const prev = [...g.keys].map((k) => previous.find((p) => normalizeName(p.nameEn) === k)).find(Boolean);
    // Details page = playable characters only: must be known to official or tools (wiki/fandom just enrich).
    if (!g.layers.has("official") && !g.layers.has("tools") && !g.rescued) continue;
    const ordered: Partial<Character>[] = PRIORITY.flatMap((s) => (g.layers.get(s) ? [g.layers.get(s)!] : []));
    if (prev) ordered.push(prev); // lowest priority: only fills fields still missing
    const out: Partial<Character> = {};
    // Display names: wiki spelling is cleaner than the tools meta keywords (e.g. "Curren Bouquetd'or"), so it ranks above tools.
    const nameOrder = [g.layers.get("official"), g.layers.get("wiki"), g.layers.get("tools"), g.layers.get("fandom"), prev].filter(Boolean) as Partial<Character>[];
    for (const f of FIELDS) {
      const hit = (f === "nameEn" ? nameOrder : ordered).find((l) => l[f] !== undefined && l[f] !== "");
      if (hit) (out as Record<string, unknown>)[f] = hit[f];
    }
    if (!out.nameEn || !out.image) continue; // shown only with an English name and an image
    const sources: Character["sources"] = [];
    for (const s of PRIORITY) {
      const fresh = g.layers.get(s)?.sources?.find((x) => x.name === s);
      const old = failed.includes(s) ? prev?.sources.find((x) => x.name === s) : undefined;
      const pick = fresh ?? old;
      if (pick) sources.push(pick);
    }
    const slug = slugify(out.nameEn);
    if (!slug) continue;
    result.push({ ...(out as Required<Pick<Character, "nameEn" | "image">>), slug, sources } as Character);
  }
  return result.sort((a, b) => a.nameEn.localeCompare(b.nameEn, "en"));
}
