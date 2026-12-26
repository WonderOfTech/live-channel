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

/** Japanese dorm values from the data: romaji + Vietnamese gloss. Latin names (Miho, Ritto) pass through. */
const DORM_LABELS: Record<string, { romaji: string; vi: string }> = {
  "一人暮らし": { romaji: "Hitorigurashi", vi: "Sống một mình" },
};

export function dormLabel(dorm: string): { name: string; note?: string } {
  const l = DORM_LABELS[dorm.trim()];
  return l ? { name: l.romaji, note: l.vi } : { name: dorm };
}

/** "Hitorigurashi (Sống một mình)" */
export function formatDorm(dorm: string): string {
  const { name, note } = dormLabel(dorm);
  return note ? `${name} (${note})` : name;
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

const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
};

/** "Apr 30" / "April 30" -> "30 tháng 4". Unknown formats pass through unchanged. */
export function formatBirthday(birthday: string): string {
  const m = /^([A-Za-z]+)\.?\s+(\d{1,2})$/.exec(birthday.trim());
  const month = m ? MONTHS[m[1].toLowerCase()] : undefined;
  const day = m ? Number(m[2]) : NaN;
  return month && day >= 1 && day <= 31 ? `${day} tháng ${month}` : birthday;
}

/** "165cm" -> "165 cm". Unknown formats pass through unchanged. */
export function formatHeight(height: string): string {
  const m = /^(\d+(?:[.,]\d+)?)\s*cm$/i.exec(height.trim());
  return m ? `${m[1]} cm` : height;
}
