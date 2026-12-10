const YEAR_LABELS: Record<string, string> = {
  "高等部1年": "Cao trung năm 1", "高等部2年": "Cao trung năm 2", "高等部3年": "Cao trung năm 3",
  "中等部1年": "Trung học cơ sở năm 1", "中等部2年": "Trung học cơ sở năm 2", "中等部3年": "Trung học cơ sở năm 3",
  "未実装": "Chưa triển khai",
};

/** "高等部1年" -> "高等部1年 (Cao trung năm 1)"; unknown values pass through. */
export function yearLabel(year: string): string {
  const vi = YEAR_LABELS[year];
  return vi ? `${year} (${vi})` : year;
}

/** "A組" -> "A組 (Lớp A)" */
export function classLabel(name: string): string {
  const m = /^(.+)組$/.exec(name);
  return m ? `${name} (Lớp ${m[1]})` : name;
}

/** Relative paths get the Vite base prefix; absolute http(s) URLs are untouched. */
export function imageSrc(path: string): string {
  if (!path || /^(https?:)?\/\//.test(path) || path.startsWith("data:")) return path;
  const base = import.meta.env?.BASE_URL ?? "/";
  return base + path.replace(/^\/+/, "");
}

export const SOURCE_LABELS: Record<string, string> = {
  official: "Trang chính thức", tools: "Umamusume tools", wiki: "Umamusu Wiki", fandom: "Fandom",
};
