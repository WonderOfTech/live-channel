// npm run news -> public/data/official-news.json
// Fetches official announcements from umamusume.jp (JP) and umamusume.com (EN).
// Both sites expose the same pr_info_index JSON API their news pages use:
//   JP: GET  https://umamusume.jp/api/ajax/pr_info_index?format=json&announce_label=0&per_page=20&page=1
//   EN: POST https://umamusume.com/api/ajax/pr_info_index?format=json  {announce_label,limit,offset}
// A source that errors or returns nothing keeps its previous items; the file
// is never overwritten with an empty list. Exit code is non-zero only when
// neither source could be refreshed, so the Action fails visibly.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  mergeOfficialNews, normalizePrInfo, OFFICIAL_NEWS_LIMIT,
  type OfficialNewsFile, type OfficialNewsItem, type OfficialNewsSource,
} from "../../src/lib/officialNews";
import { USER_AGENT } from "../scrape/http";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const OUT_FILE = resolve(ROOT, "public/data/official-news.json");
const TIMEOUT_MS = 20_000;
const RETRIES = 2;

async function fetchJson(url: string, init: RequestInit = {}): Promise<unknown> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= RETRIES; attempt++) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, 1000 * 2 ** (attempt - 1)));
    try {
      const res = await fetch(url, {
        ...init,
        headers: { "user-agent": USER_AGENT, accept: "application/json", ...(init.headers ?? {}) },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status} for ${url}`);
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return await res.json();
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

async function fetchSource(source: OfficialNewsSource): Promise<OfficialNewsItem[]> {
  const payload = source === "uma_jp"
    ? await fetchJson(`https://umamusume.jp/api/ajax/pr_info_index?format=json&announce_label=0&per_page=${OFFICIAL_NEWS_LIMIT}&page=1`)
    : await fetchJson("https://umamusume.com/api/ajax/pr_info_index?format=json", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ announce_label: 0, limit: OFFICIAL_NEWS_LIMIT, offset: 0 }),
      });
  return normalizePrInfo(payload, source);
}

function readPrevious(): OfficialNewsFile | null {
  try {
    return existsSync(OUT_FILE) ? (JSON.parse(readFileSync(OUT_FILE, "utf8")) as OfficialNewsFile) : null;
  } catch {
    console.warn(`Could not read ${OUT_FILE}; ignoring previous data.`);
    return null;
  }
}

async function main() {
  const previous = readPrevious();
  const fresh: Partial<Record<OfficialNewsSource, OfficialNewsItem[]>> = {};
  for (const source of ["uma_jp", "uma_en"] as const) {
    try {
      fresh[source] = await fetchSource(source);
      console.log(`[news] ${source}: ${fresh[source].length} items, newest "${fresh[source][0]?.title ?? "-"}" (${fresh[source][0]?.publishedAt ?? "-"})`);
      if (fresh[source].length === 0) console.warn(`[news] ${source}: returned 0 items, keeping previous data for this source.`);
    } catch (e) {
      console.warn(`[news] ${source}: fetch failed (${(e as Error).message}), keeping previous data for this source.`);
    }
  }
  const { file, stale, updated } = mergeOfficialNews(previous, fresh, new Date());
  if (stale.length) console.warn(`[news] stale sources kept from previous file: ${stale.join(", ")}`);
  if (updated.length === 0) {
    console.error("[news] neither source refreshed; leaving official-news.json unchanged.");
    process.exitCode = 1;
    return;
  }
  mkdirSync(dirname(OUT_FILE), { recursive: true });
  writeFileSync(OUT_FILE, `${JSON.stringify(file, null, 2)}\n`);
  console.log(`[news] wrote ${file.items.length} items to public/data/official-news.json (updated: ${updated.join(", ")})`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
