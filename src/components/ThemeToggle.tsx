import { useTheme, type ThemeState } from "../lib/theme";

const NEXT: Record<ThemeState["mode"], ThemeState["mode"]> = {
  light: "dark",
  dark: "system",
  system: "light",
};
const ICON: Record<ThemeState["mode"], string> = { light: "☀️", dark: "🌙", system: "🖥️" };
const LABEL: Record<ThemeState["mode"], string> = { light: "Sáng", dark: "Tối", system: "Theo hệ thống" };

export default function ThemeToggle() {
  const [theme, setTheme] = useTheme();
  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={`Chế độ giao diện: ${LABEL[theme.mode]}. Bấm để đổi sang ${LABEL[NEXT[theme.mode]]}`}
      title={LABEL[theme.mode]}
      onClick={() => setTheme({ ...theme, mode: NEXT[theme.mode] })}
    >
      {ICON[theme.mode]}
    </button>
  );
}
