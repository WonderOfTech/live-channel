// npm run scrape  ->  public/data/characters.json + public/data/classes.json
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Character, ClassGroup } from "../../src/lib/characters";
import { applyClasses, scrapeClasses } from "./classes";
import { scrapeFandom } from "./fandom";
import { createHttp } from "./http";
import { DEFAULT_MIN_SOURCE_RATIO, failedSources, merge, previousSourceCounts } from "./merge";
import { scrapeOfficial } from "./official";
import { scrapeTools } from "./tools";
import { scrapeWiki } from "./wiki";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const DATA = resolve(ROOT, "public/data");
const CHAR_FILE = resolve(DATA, "characters.json");
const CLASS_FILE = resolve(DATA, "classes.json");

function readJson<T>(file: string, fallback: T): T {
  try {
    return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T) : fallback;
  } catch {
    console.warn(`Could not read ${file}; ignoring previous data.`);
    return fallback;
  }
}

/** HEAD each image without a referer; if the host answers 403, store a <=300px WebP thumbnail in the repo instead. */
async function protectImages(characters: Character[], http: ReturnType<typeof createHttp>): Promise<Character[]> {
  let sharp: typeof import("sharp").default | null = null;
  const out: Character[] = [];
  let blocked = 0;
  let checked = 0;
  let skipped = 0;
  for (const c of characters) {
    if (!/^https?:/.test(c.image)) {
      out.push(c);
      continue;
    }
    const status = await http.headStatus(c.image);
    if (typeof status === "number") checked++;
    else skipped++;
    if (status !== 403) {
      out.push(c);
      continue;
    }
    blocked++;
    try {
      sharp ??= (await import("sharp")).default;
      const buf = await http.fetchBuffer(c.image);
      mkdirSync(resolve(DATA, "img"), { recursive: true });
      await sharp(buf).resize(300, 300, { fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toFile(resolve(DATA, "img", `${c.slug}.webp`));
      out.push({ ...c, image: `data/img/${c.slug}.webp` }); // relative to the site base
    } catch (e) {
      console.warn(`[images] hotlink blocked for ${c.slug} and thumbnail failed: ${(e as Error).message}`);
      out.push(c);
    }
  }
  console.log(`[images] total ${characters.length}: checked ${checked}, blocked (403) ${blocked}, skipped (robots-disallowed or unreachable) ${skipped}`);
  return out;
}

// Shrink guard: refuse to overwrite with fewer characters than before. Override deliberately with
// `npm run scrape -- --allow-shrink` (or SCRAPE_ALLOW_SHRINK=1), e.g. after tightening the character filter.
const ALLOW_SHRINK = process.argv.includes("--allow-shrink") || process.env.SCRAPE_ALLOW_SHRINK === "1";

async function main() {
  const http = createHttp();
  const fetchHtml = http.fetchText;
  const previous = readJson<Character[]>(CHAR_FILE, []);
  const previousClasses = readJson<ClassGroup[]>(CLASS_FILE, []);

  const official = await scrapeOfficial(fetchHtml);
  const tools = await scrapeTools(fetchHtml);
  const wiki = await scrapeWiki(fetchHtml);
  const fandom = await scrapeFandom(fetchHtml);
  const classGroups = await scrapeClasses(fetchHtml);
  const perSource = { official, tools, wiki, fandom };
  const counts = { official: official.length, tools: tools.length, wiki: wiki.length, fandom: fandom.length, classes: classGroups.length };
  const previousCounts = previousSourceCounts(previous);
  console.log("Per source:", counts);
  console.log("Previous per source:", previousCounts);
  const degraded = failedSources(perSource, previous, { allowShrink: ALLOW_SHRINK });
  for (const name of degraded) {
    const fresh = counts[name];
    const before = previousCounts[name];
    const ratio = before > 0 ? ` (${Math.round((fresh / before) * 100)}% of previous ${before}; threshold ${Math.round(DEFAULT_MIN_SOURCE_RATIO * 100)}%)` : "";
    console.warn(`[degraded] ${name} returned ${fresh}${ratio}; previous data is kept for characters/fields it omitted.`);
  }
  if (classGroups.length === 0) console.warn("[degraded] classes returned nothing; previous class data is kept.");

  const merged = merge(perSource, previous, { allowShrink: ALLOW_SHRINK });
  console.log(`Merged ${merged.length} characters (previous ${previous.length}).`);
  if (previous.length > 0 && merged.length < previous.length && !ALLOW_SHRINK) {
    console.error(`Refusing to write: merged ${merged.length} characters < previous ${previous.length}. Keeping existing files (use --allow-shrink to override).`);
    process.exit(1);
  }
  if (merged.length === 0) {
    console.error("No characters scraped; nothing written.");
    process.exit(1);
  }

  const withClasses = applyClasses(merged, classGroups.length ? classGroups : previousClasses);
  const classes = withClasses.classes.length ? withClasses.classes : previousClasses;
  const characters = await protectImages(withClasses.characters, http);

  mkdirSync(DATA, { recursive: true });
  writeFileSync(CHAR_FILE, `${JSON.stringify(characters, null, 2)}\n`);
  writeFileSync(CLASS_FILE, `${JSON.stringify(classes, null, 2)}\n`);
  console.log(`Wrote ${characters.length} characters and ${classes.length} class groups.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
