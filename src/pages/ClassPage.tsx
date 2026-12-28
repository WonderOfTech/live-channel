import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import PageLoading from "../components/PageLoading";
import { loadClasses, type ClassGroup } from "../lib/characters";
import { useCharacters } from "../lib/useCharacters";
import { classLabel, yearLabel } from "../lib/charView";
import { matchesSearch } from "../lib/search";

type ShownGroup = { group: ClassGroup; members: string[] };

export default function ClassPage() {
  const { chars, error: charsError, reload: reloadChars } = useCharacters();
  const [classes, setClasses] = useState<ClassGroup[] | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let alive = true;
    setError("");
    loadClasses(version > 0)
      .then((c) => alive && setClasses(c))
      .catch((e) => { if (alive) { setClasses((prev) => prev ?? []); setError(e instanceof Error ? e.message : "Không tải được danh sách lớp"); } });
    return () => { alive = false; };
  }, [version]);
  const retry = () => { reloadChars(); setVersion((v) => v + 1); };

  const bySlug = useMemo(() => new Map((chars ?? []).map((c) => [c.slug, c])), [chars]);
  const names = useMemo(() => new Map((chars ?? []).map((c) => [c.slug, c.nameEn])), [chars]);

  // A query matching the class/year keeps the whole class; otherwise only
  // members whose name matches stay, so searching a character finds her class.
  const shown = useMemo<ShownGroup[]>(() => {
    if (!q.trim()) return (classes ?? []).map((group) => ({ group, members: group.members }));
    const out: ShownGroup[] = [];
    for (const group of classes ?? []) {
      if (matchesSearch(q, group.className, classLabel(group.className), group.year, yearLabel(group.year))) {
        out.push({ group, members: group.members });
        continue;
      }
      const members = group.members.filter((slug) => {
        const c = bySlug.get(slug);
        return matchesSearch(q, c?.nameEn, c?.nameJp, slug.replace(/-/g, " "));
      });
      if (members.length > 0) out.push({ group, members });
    }
    return out;
  }, [classes, q, bySlug]);

  const byYear = useMemo(() => {
    const m = new Map<string, ShownGroup[]>();
    for (const s of shown) m.set(s.group.year, [...(m.get(s.group.year) ?? []), s]);
    return [...m.entries()];
  }, [shown]);

  const totalMembers = (classes ?? []).reduce((n, g) => n + g.members.length, 0);
  const shownMembers = shown.reduce((n, s) => n + s.members.length, 0);

  return (
    <section>
      <h1>Class</h1>
      <p className="muted">Danh sách lớp của nhân vật theo khối. Tìm theo tên lớp (ví dụ “Lớp A”) hoặc tên nhân vật, gõ không dấu cũng được.</p>
      <div className="toolbar">
        <label className="search-field">
          <span>Tìm lớp hoặc nhân vật</span>
          <input
            type="search" placeholder="Ví dụ: Lớp A, Special Week…"
            value={q} onChange={(e) => setQ(e.target.value)}
          />
        </label>
        {q && (
          <button className="btn btn-ghost" type="button" onClick={() => setQ("")}>Xóa bộ lọc</button>
        )}
      </div>
      {(error || charsError) && (
        <div className="card stack" role="alert">
          <p className="error">{error || charsError}</p>
          <button className="btn btn-ghost" type="button" onClick={retry}>Thử tải lại</button>
        </div>
      )}
      {classes === null ? (
        <PageLoading loading variant="cards" label="Đang tải danh sách lớp…" />
      ) : (
        <>
          <p className="muted" role="status">
            Đang hiện {shown.length}/{(classes ?? []).length} lớp · {shownMembers}/{totalMembers} nhân vật
          </p>
          {shown.length === 0 && !error && (
            <div className="card stack">
              <p>Không có lớp hay nhân vật nào khớp với “{q.trim()}”.</p>
              <p><button className="btn btn-ghost" type="button" onClick={() => setQ("")}>Xóa bộ lọc</button></p>
            </div>
          )}
          {byYear.map(([year, groups]) => (
            <div key={year} className="year-block">
              <h2>{yearLabel(year)}</h2>
              <div className="class-grid">
                {groups.map(({ group: g, members }) => (
                  <div key={`${g.year}-${g.className}`} className="card">
                    <h3>{classLabel(g.className)}</h3>
                    <ul className="member-list">
                      {members.map((slug) => (
                        <li key={slug}><Link to={`/details/${slug}`}>{names.get(slug) ?? slug}</Link></li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
