import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export function fixture(name: string): string {
  return readFileSync(fileURLToPath(new URL(`../../scripts/scrape/fixtures/${name}`, import.meta.url)), "utf8");
}

/** fetchHtml that serves canned bodies by exact URL and throws for anything else. */
export function fakeFetch(map: Record<string, string>) {
  return async (url: string): Promise<string> => {
    if (url in map) return map[url];
    throw new Error(`no fixture for ${url}`);
  };
}
