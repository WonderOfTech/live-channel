export type WheelKind = "artist" | "uma";
export type WheelMode = "keep" | "remove";
export type WheelEntry = { id: string; name: string; detail?: string; image?: string; custom?: boolean };
export type SpinRecord = { name: string; at: string };

/** Only the differences from the source list are stored, so new artists show up on their own. */
export type WheelState = {
  removed: string[];
  added: { id: string; name: string }[];
  mode: WheelMode;
  history: SpinRecord[];
};

export const HISTORY_LIMIT = 200;

export const emptyWheel = (): WheelState => ({ removed: [], added: [], mode: "keep", history: [] });

const storageKey = (kind: WheelKind) => `lyc.wheel.${kind}`;
const isStr = (v: unknown): v is string => typeof v === "string";
const list = (v: unknown): any[] => (Array.isArray(v) ? v : []);

export function loadWheel(kind: WheelKind): WheelState {
  try {
    const p = JSON.parse(localStorage.getItem(storageKey(kind)) ?? "null");
    return {
      removed: list(p?.removed).filter(isStr),
      added: list(p?.added).filter((e) => isStr(e?.id) && isStr(e?.name)).map(({ id, name }) => ({ id, name })),
      mode: p?.mode === "remove" ? "remove" : "keep",
      history: list(p?.history)
        .filter((h) => isStr(h?.name) && isStr(h?.at) && !Number.isNaN(Date.parse(h.at)))
        .map(({ name, at }) => ({ name, at }))
        .slice(0, HISTORY_LIMIT),
    };
  } catch {
    return emptyWheel();
  }
}

export function saveWheel(kind: WheelKind, s: WheelState): void {
  try { localStorage.setItem(storageKey(kind), JSON.stringify(s)); } catch { /* storage unavailable */ }
}

const allEntries = (base: WheelEntry[], s: WheelState): WheelEntry[] =>
  [...s.added.map((e) => ({ ...e, custom: true })), ...base];

/** Names currently on the wheel: the user's own names first, then the source list. */
export function activeEntries(base: WheelEntry[], s: WheelState): WheelEntry[] {
  const removed = new Set(s.removed);
  return allEntries(base, s).filter((e) => !removed.has(e.id));
}

export function removedCount(base: WheelEntry[], s: WheelState): number {
  return allEntries(base, s).length - activeEntries(base, s).length;
}

const nameKey = (name: string) => name.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();

/** Adds a name, or brings it back when it was taken off. Returns null when it is blank or already on the wheel. */
export function addName(base: WheelEntry[], s: WheelState, raw: string): WheelState | null {
  const key = nameKey(raw);
  if (!key || activeEntries(base, s).some((e) => nameKey(e.name) === key)) return null;
  const known = allEntries(base, s).find((e) => nameKey(e.name) === key);
  if (known) return { ...s, removed: s.removed.filter((id) => id !== known.id) };
  return { ...s, added: [{ id: `custom:${key}`, name: raw.trim().replace(/\s+/g, " ") }, ...s.added] };
}

/** Manual removal: the user's own names are deleted, source names are only hidden from the wheel. */
export function removeEntry(s: WheelState, entry: WheelEntry): WheelState {
  return entry.custom
    ? { ...s, added: s.added.filter((e) => e.id !== entry.id) }
    : { ...s, removed: [...s.removed, entry.id] };
}

export function recordSpin(s: WheelState, winner: WheelEntry, at: string): WheelState {
  return {
    ...s,
    history: [{ name: winner.name, at }, ...s.history].slice(0, HISTORY_LIMIT),
    removed: s.mode === "remove" ? [...s.removed, winner.id] : s.removed,
  };
}

/** Uniform integer in [0, n), without modulo bias. */
export function randomIndex(n: number): number {
  const limit = Math.floor(2 ** 32 / n) * n;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf); while (buf[0] >= limit);
  return buf[0] % n;
}

const mod360 = (d: number) => ((d % 360) + 360) % 360;

/** Rotation (deg, clockwise) that stops slice `index` under the top pointer after `turns` full turns. */
export function targetRotation(from: number, index: number, count: number, turns: number, within = 0.5): number {
  const stop = mod360(-((index + within) * 360) / count);
  return from + turns * 360 + mod360(stop - from);
}

/** Slice under the top pointer at a given rotation. */
export function indexAt(rotation: number, count: number): number {
  return Math.min(count - 1, Math.floor((mod360(-rotation) / 360) * count));
}

/** Approximate glyph width in em: Japanese, Korean, Chinese and emoji are about twice as wide as Latin. */
function charWidth(ch: string): number {
  if (/[\u200d\ufe0e\ufe0f]|\p{M}/u.test(ch)) return 0;
  if (/[\uff61-\uff9f]/.test(ch)) return 0.6;
  if (/[MW@]/.test(ch)) return 1.05;
  if (/[A-Z]/.test(ch)) return 0.75;
  return /[\u1100-\u11ff\u2e80-\ud7ff\uf900-\ufaff\uff00-\uffef]|\p{Extended_Pictographic}/u.test(ch) && !/[0-9]/.test(ch) ? 1.05 : 0.6;
}

const textWidth = (s: string) => [...s].reduce((w, ch) => w + charWidth(ch), 0);

/**
 * Name as drawn on a slice at most `maxEm` wide. A name that is too long first loses its
 * "@event/booth" suffix ("ND@C109 1日目 南a-01b" -> "ND"), then gets an ellipsis.
 */
export function wheelLabel(name: string, maxEm: number): string {
  if (textWidth(name) <= maxEm) return name;
  const short = name.split(/[@＠]/)[0].trim() || name;
  if (textWidth(short) <= maxEm) return short;
  let out = "";
  let width = 1; // room for the ellipsis
  for (const ch of short) {
    width += charWidth(ch);
    if (width > maxEm) break;
    out += ch;
  }
  return `${out.trimEnd()}…`;
}
