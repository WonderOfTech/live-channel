import { Link } from "react-router-dom";
import { DEFAULT_THEME, PRESETS, useSystemDark, useTheme, type PresetId, type ThemeColors, type ThemeState } from "../lib/theme";

const MODES: { id: ThemeState["mode"]; label: string }[] = [
  { id: "light", label: "Sáng" },
  { id: "dark", label: "Tối" },
  { id: "system", label: "Theo hệ thống" },
];

const FIELDS: { key: keyof ThemeColors; label: string }[] = [
  { key: "primary", label: "Màu chính" },
  { key: "accent", label: "Màu nhấn" },
  { key: "background", label: "Màu nền" },
];

export default function Settings() {
  const [theme, setTheme] = useTheme();
  const systemDark = useSystemDark();
  const previewIsDark = theme.mode === "dark" || (theme.mode === "system" && systemDark);

  return (
    <section className="settings">
      <h1>Giao diện</h1>

      <h2>Chế độ</h2>
      <div className="mode-group" role="radiogroup" aria-label="Chế độ">
        {MODES.map((m) => (
          <label key={m.id} className="mode-option">
            <input
              type="radio"
              name="mode"
              checked={theme.mode === m.id}
              onChange={() => setTheme({ ...theme, mode: m.id })}
            />
            {m.label}
          </label>
        ))}
      </div>

      <h2>Theme mẫu</h2>
      <div className="preset-grid">
        {(Object.keys(PRESETS) as PresetId[]).map((id) => {
          const c = PRESETS[id][previewIsDark ? "dark" : "light"];
          return (
            <button
              key={id}
              type="button"
              className={"preset-card" + (theme.preset === id ? " selected" : "")}
              aria-pressed={theme.preset === id}
              onClick={() => setTheme({ ...theme, preset: id })}
            >
              <span className="swatches" aria-hidden="true">
                {[c.background, c.primary, c.accent].map((col, i) => (
                  <span key={i} className="swatch" style={{ background: col }} />
                ))}
              </span>
              <span>{PRESETS[id].name}</span>
            </button>
          );
        })}
      </div>

      <h2>Tự chỉnh màu</h2>
      <div className="custom-colors">
        {FIELDS.map((f) => (
          <label key={f.key} className="color-field">
            {f.label}
            <input
              type="color"
              value={theme.custom[f.key]}
              onChange={(e) =>
                setTheme({ ...theme, preset: "custom", custom: { ...theme.custom, [f.key]: e.target.value.toUpperCase() } })
              }
            />
          </label>
        ))}
      </div>
      <div
        className="custom-preview"
        style={{ background: theme.custom.background, borderColor: theme.custom.accent }}
        aria-hidden="true"
      >
        <span style={{ background: theme.custom.primary }} />
        <span style={{ background: theme.custom.accent }} />
      </div>

      <p>
        <button type="button" className="btn" onClick={() => setTheme(DEFAULT_THEME)}>
          Khôi phục mặc định
        </button>
      </p>

      <h2>Dữ liệu</h2>
      <p><Link to="/trash">Thùng rác</Link></p>
    </section>
  );
}
