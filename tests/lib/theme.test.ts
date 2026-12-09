import {
  DEFAULT_THEME,
  PRESETS,
  contrast,
  loadTheme,
  resolveTokens,
  type PresetId,
  type ThemeState,
} from "../../src/lib/theme";

describe("theme", () => {
  beforeEach(() => localStorage.clear());

  it("pinkRose light primary is #B66878", () => {
    expect(PRESETS.pinkRose.light.primary).toBe("#B66878");
    const t = resolveTokens({ ...DEFAULT_THEME, mode: "light" }, false);
    expect(t["--color-primary"].toUpperCase()).toBe("#B66878");
  });

  it("pinkRose light bg is #F8D9DF or lighter and text contrasts >= 4.5:1", () => {
    const t = resolveTokens({ ...DEFAULT_THEME, mode: "light" }, false);
    expect(contrast(t["--color-bg"], "#F8D9DF")).toBeLessThan(1.3);
    expect(contrast(t["--color-text"], t["--color-bg"])).toBeGreaterThanOrEqual(4.5);
  });

  it("text contrasts >= 4.5:1 with bg in every preset and mode", () => {
    for (const id of Object.keys(PRESETS) as PresetId[]) {
      for (const mode of ["light", "dark"] as const) {
        const t = resolveTokens({ ...DEFAULT_THEME, preset: id, mode }, false);
        expect(contrast(t["--color-text"], t["--color-bg"])).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("custom preset uses custom colors", () => {
    const s: ThemeState = {
      mode: "light",
      preset: "custom",
      custom: { primary: "#112233", accent: "#445566", background: "#FFEEDD" },
    };
    const t = resolveTokens(s, false);
    expect(t["--color-primary"]).toBe("#112233");
    expect(t["--color-accent"]).toBe("#445566");
    expect(t["--color-bg"]).toBe("#FFEEDD");
  });

  it("system mode follows systemDark", () => {
    const s: ThemeState = { ...DEFAULT_THEME, preset: "nightRose", mode: "system" };
    expect(resolveTokens(s, true)["--color-bg"]).toBe(PRESETS.nightRose.dark.background);
    expect(resolveTokens(s, false)["--color-bg"]).toBe(PRESETS.nightRose.light.background);
  });

  it("loadTheme returns DEFAULT_THEME on corrupt localStorage JSON", () => {
    localStorage.setItem("lyc.theme", "{not json");
    expect(loadTheme()).toEqual(DEFAULT_THEME);
  });
});

describe("theme hardening", () => {
  beforeEach(() => localStorage.clear());

  it("loadTheme rejects prototype-key preset and bad colors", () => {
    const custom = DEFAULT_THEME.custom;
    localStorage.setItem("lyc.theme", JSON.stringify({ mode: "light", preset: "constructor", custom }));
    expect(loadTheme()).toEqual(DEFAULT_THEME);
    localStorage.setItem(
      "lyc.theme",
      JSON.stringify({ mode: "light", preset: "custom", custom: { ...custom, primary: "red" } }),
    );
    expect(loadTheme()).toEqual(DEFAULT_THEME);
  });
});
