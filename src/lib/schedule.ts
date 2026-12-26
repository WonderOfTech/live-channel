import { fetchWithTimeout } from "./timeout";

export const SHEET_ID = "1w-RnsChsVtOMnlryi_hcmSSNGZt0vZUnhf5Z6Hkunag";
export const SHEET_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit`;
export const HEADER_LABEL = "Khung giờ / Ca";
export const UMADAY_LABEL = "Umaday của tuần này:";
export const EMPTY_MARK = "-";
export const ERROR_TEXT = "Không đọc được Google Sheet (kiểm tra quyền chia sẻ)";

export type Worklog = { title: string; days: string[]; slots: { label: string; cells: string[] }[]; umaday: string };
export type WorklogResult = { status: "ok"; data: Worklog } | { status: "missing" } | { status: "error" };

const pad = (n: number) => String(n).padStart(2, "0");
const ddmm = (d: Date) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;

export function weekStart(d: Date): Date {
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  s.setDate(s.getDate() - dayIndex(d));
  return s;
}

export function dayIndex(d: Date): number {
  return (d.getDay() + 6) % 7;
}

export function weekTabName(d: Date): string {
  const s = weekStart(d);
  const e = new Date(s.getFullYear(), s.getMonth(), s.getDate() + 6);
  return `${ddmm(s)} - ${ddmm(e)}`;
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
      } else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      rows.push(row); row = [];
    } else cell += c;
  }
  if (cell !== "" || row.length > 0) { row.push(cell); rows.push(row); }
  return rows;
}

const isBlank = (r: string[]) => r.every((c) => c.trim() === "");

export function parseWorklog(rows: string[][]): Worklog | null {
  const first = (r: string[]) => (r[0] ?? "").trim();
  const h = rows.findIndex((r) => first(r) === HEADER_LABEL || first(r).endsWith(HEADER_LABEL));
  if (h < 0) return null;
  // Merged case: gviz may glue the title row and the header row into one cell.
  const merged = first(rows[h]).slice(0, first(rows[h]).length - HEADER_LABEL.length).trim();
  const title = (rows.slice(0, h).find((r) => first(r) !== "")?.[0] ?? merged).trim();
  const fit = (r: string[]) => Array.from({ length: 7 }, (_, i) => (r[i + 1] ?? "").trim());
  const days = fit(rows[h]);
  const slots: Worklog["slots"] = [];
  let umaday = "";
  for (let i = h + 1; i < rows.length; i++) {
    const r = rows[i];
    if (isBlank(r) || (r[0] ?? "").trim() === UMADAY_LABEL) break;
    slots.push({ label: (r[0] ?? "").trim(), cells: fit(r) });
  }
  const u = rows.findIndex((r, i) => i > h && (r[0] ?? "").trim() === UMADAY_LABEL);
  if (u >= 0) {
    umaday =
      rows[u].slice(1).map((c) => c.trim()).find((c) => c !== "") ??
      rows.slice(u + 1).flat().map((c) => c.trim()).find((c) => c !== "") ??
      "";
  }
  return { title, days, slots, umaday };
}

/** The sheet changes rarely; share one fetch between Home and Schedule for a minute. */
export const WORKLOG_TTL_MS = 60_000;
const worklogCache = new Map<string, { at: number; promise: Promise<WorklogResult>; value?: WorklogResult }>();

/** Synchronous peek so revisiting a cached week renders without a skeleton flash. */
export function cachedWorklog(d: Date): WorklogResult | null {
  const hit = worklogCache.get(weekTabName(d));
  if (!hit || Date.now() - hit.at >= WORKLOG_TTL_MS) return null;
  return hit.value ?? null;
}

export function clearWorklogCache(): void {
  worklogCache.clear();
}

export async function fetchWorklog(
  d: Date,
  fetchFn: typeof fetch = fetch,
  options: { force?: boolean } = {},
): Promise<WorklogResult> {
  const tab = weekTabName(d);
  const hit = worklogCache.get(tab);
  if (!options.force && hit && Date.now() - hit.at < WORKLOG_TTL_MS) return hit.promise;
  const promise = loadWorklog(d, tab, fetchFn);
  const entry: { at: number; promise: Promise<WorklogResult>; value?: WorklogResult } = { at: Date.now(), promise };
  worklogCache.set(tab, entry);
  void promise.then((r) => { entry.value = r; });
  const result = await promise;
  if (result.status === "error" && worklogCache.get(tab)?.promise === promise) worklogCache.delete(tab);
  return result;
}

async function loadWorklog(d: Date, tab: string, fetchFn: typeof fetch): Promise<WorklogResult> {
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&headers=0&sheet=${encodeURIComponent(tab)}`;
  let text: string;
  try {
    const res = await fetchWithTimeout(fetchFn, url);
    if (!res.ok) return { status: "error" };
    text = await res.text();
  } catch {
    return { status: "error" };
  }
  if (/^\s*</.test(text)) return { status: "error" };
  const data = parseWorklog(parseCsv(text));
  const s = weekStart(d);
  const full = `${ddmm(s)}/${s.getFullYear()}`;
  return !data || !data.title.includes(full) ? { status: "missing" } : { status: "ok", data };
}

export function slotHour(label: string): number | null {
  const paren = label.match(/\(([^)]*)\)/);
  const m = (paren && paren[1].match(/(\d+)h/)) || label.match(/(\d+)h/);
  return m ? Number(m[1]) : null;
}

/** Latest slot whose hour <= nowHour; otherwise the first upcoming one. -1 if no slot has an hour. */
export function currentSlotIndex(labels: string[], nowHour: number): number {
  let best = -1;
  let bestHour = -1;
  let next = -1;
  let nextHour = Infinity;
  labels.forEach((l, i) => {
    const h = slotHour(l);
    if (h === null) return;
    if (h <= nowHour && h >= bestHour) { best = i; bestHour = h; }
    if (h > nowHour && h < nextHour) { next = i; nextHour = h; }
  });
  return best >= 0 ? best : next;
}

/** A cell anyone can sign up for: truly empty ("-" means "no shift here"). */
export const isFreeCell = (c: string) => c.trim() === "";

/** Date of day `i` (Mon=0) in the week containing `anchor`. */
export function dayDate(anchor: Date, i: number): Date {
  const s = weekStart(anchor);
  return new Date(s.getFullYear(), s.getMonth(), s.getDate() + i);
}

/** Short `dd/MM` label for a date. */
export const formatDayDate = (d: Date) => ddmm(d);

/** True when day `i` (Mon=0) of the week containing `anchor` is before `today`'s date. */
export function isPastDay(anchor: Date, i: number, today: Date): boolean {
  return dayDate(anchor, i) < new Date(today.getFullYear(), today.getMonth(), today.getDate());
}

export function collectNames(w: Worklog): string[] {
  const set = new Set<string>();
  for (const s of w.slots) for (const c of s.cells) if (c && c !== EMPTY_MARK) set.add(c);
  return [...set].sort((a, b) => a.localeCompare(b));
}
