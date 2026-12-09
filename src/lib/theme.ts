import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

export type ThemeColors = { primary: string; accent: string; background: string };
export type PresetId = "pinkRose" | "sakura" | "nightRose" | "lavender";
export type ThemeState = {
  mode: "light" | "dark" | "system";
  preset: PresetId | "custom";
  custom: ThemeColors;
};

export const STORAGE_KEY = "lyc.theme";

export const PRESETS: Record<PresetId, { name: string; light: ThemeColors; dark: ThemeColors }> = {
  pinkRose: {
    name: "Pink Rose",
    light: { primary: "#B66878", accent: "#C98895", background: "#F8D9DF" },
    dark: { primary: "#D49BA7", accent: "#C98895", background: "#2A1A1F" },
  },
  sakura: {
    name: "Sakura",
    light: { primary: "#C2607A", accent: "#E79AB0", background: "#FFEFF3" },
    dark: { primary: "#E79AB0", accent: "#C2607A", background: "#2B1B21" },
  },
  nightRose: {
    name: "Night Rose",
    light: { primary: "#8E3B58", accent: "#B86A85", background: "#F3E1E8" },
    dark: { primary: "#E08CA8", accent: "#B86A85", background: "#1B1017" },
  },
  lavender: {
    name: "Lavender Dream",
    light: { primary: "#8A6BB5", accent: "#B79AD6", background: "#F1E6F8" },
    dark: { primary: "#B79AD6", accent: "#8A6BB5", background: "#1F1827" },
  },
};

export const DEFAULT_THEME: ThemeState = {
  mode: "system",
  preset: "pinkRose",
  custom: { ...PRESETS.pinkRose.light },
};

function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex([r, g, b]: [number, number, number]): string {
  return "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase();
}

function mix(a: string, b: string, t: number): string {
  const x = hexToRgb(a);
  const y = hexToRgb(b);
  return rgbToHex([0, 1, 2].map((i) => x[i] + (y[i] - x[i]) * t) as [number, number, number]);
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

const DARK_TEXT = "#2B1D21";
const LIGHT_TEXT = "#F8EBEE";

export function resolveTokens(state: ThemeState, systemDark: boolean): Record<string, string> {
  const dark = state.mode === "dark" || (state.mode === "system" && systemDark);
  const c =
    state.preset === "custom"
      ? state.custom
      : PRESETS[state.preset][dark ? "dark" : "light"];
  const bg = c.background;
  const text =
    contrast(DARK_TEXT, bg) >= contrast(LIGHT_TEXT, bg) ? DARK_TEXT : LIGHT_TEXT;
  const bgIsDark = text === LIGHT_TEXT;
  return {
    "--color-primary": c.primary,
    "--color-accent": c.accent,
    "--color-on-primary": contrast("#FFFFFF", c.primary) >= contrast(DARK_TEXT, c.primary) ? "#FFFFFF" : DARK_TEXT,
    "--color-bg": bg,
    "--color-surface": bgIsDark ? mix(bg, "#FFFFFF", 0.08) : mix(bg, "#FFFFFF", 0.55),
    "--color-text": text,
    "--color-muted": mix(text, bg, 0.3),
    "--color-border": mix(c.primary, bg, bgIsDark ? 0.6 : 0.55),
  };
}

export function loadTheme(): ThemeState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_THEME;
    const p = JSON.parse(raw);
    const modeOk = ["light", "dark", "system"].includes(p?.mode);
    const presetOk = p?.preset === "custom" || (typeof p?.preset === "string" && Object.hasOwn(PRESETS, p.preset));
    const cu = p?.custom;
    const customOk =
      cu && ["primary", "accent", "background"].every((k) => typeof cu[k] === "string" && /^#[0-9a-fA-F]{6}$/.test(cu[k]));
    if (!modeOk || !presetOk || !customOk) return DEFAULT_THEME;
    return { mode: p.mode, preset: p.preset, custom: cu };
  } catch {
    return DEFAULT_THEME;
  }
}

export function saveTheme(s: ThemeState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    /* ignore quota/privacy errors */
  }
}

export function applyTheme(tokens: Record<string, string>): void {
  const root = document.documentElement;
  for (const [k, v] of Object.entries(tokens)) root.style.setProperty(k, v);
}

const DARK_QUERY = "(prefers-color-scheme: dark)";

export function systemPrefersDark(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia(DARK_QUERY).matches
    : false;
}

export function useSystemDark(): boolean {
  const [systemDark, setSystemDark] = useState<boolean>(() => systemPrefersDark());
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia(DARK_QUERY);
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    setSystemDark(mq.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);
  return systemDark;
}

// Shared store: every useTheme instance sees the same state.
const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cachedState: ThemeState = DEFAULT_THEME;

function getSnapshot(): ThemeState {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedState = loadTheme();
  }
  return cachedState;
}

function notify() {
  listeners.forEach((l) => l());
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === STORAGE_KEY) l();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

export function useTheme(): [ThemeState, (s: ThemeState) => void] {
  const state = useSyncExternalStore(subscribe, getSnapshot, () => DEFAULT_THEME);
  const systemDark = useSystemDark();

  useEffect(() => {
    applyTheme(resolveTokens(state, systemDark));
  }, [state, systemDark]);

  const set = useCallback((s: ThemeState) => {
    saveTheme(s);
    notify();
  }, []);

  return [state, set];
}
