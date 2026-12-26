import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import PageLoading from "../components/PageLoading";
import { loadClasses, type ClassGroup } from "../lib/characters";
import { useCharacters } from "../lib/useCharacters";
import { classLabel, yearLabel } from "../lib/charView";

export default function ClassPage() {
  const { chars, error: charsError, reload: reloadChars } = useCharacters();
  const [classes, setClasses] = useState<ClassGroup[] | null>(null);
  const [error, setError] = useState("");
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

  const names = useMemo(() => new Map((chars ?? []).map((c) => [c.slug, c.nameEn])), [chars]);
  const byYear = useMemo(() => {
    const m = new Map<string, ClassGroup[]>();
    for (const g of classes ?? []) m.set(g.year, [...(m.get(g.year) ?? []), g]);
    return [...m.entries()];
  }, [classes]);

  return (
    <section>
      <h1>Class</h1>
      {(error || charsError) && (
        <div className="card stack" role="alert">
          <p className="error">{error || charsError}</p>
          <button className="btn btn-ghost" type="button" onClick={retry}>Thử tải lại</button>
        </div>
      )}
      {classes === null && <PageLoading loading variant="cards" label="Đang tải danh sách lớp…" />}
      {byYear.map(([year, groups]) => (
        <div key={year} className="year-block">
          <h2>{yearLabel(year)}</h2>
          <div className="class-grid">
            {groups.map((g) => (
              <div key={g.className} className="card">
                <h3>{classLabel(g.className)}</h3>
                <ul className="member-list">
                  {g.members.map((slug) => (
                    <li key={slug}><Link to={`/details/${slug}`}>{names.get(slug) ?? slug}</Link></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
