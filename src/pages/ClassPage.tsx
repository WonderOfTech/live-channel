import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import PageLoading from "../components/PageLoading";
import { loadClasses, type ClassGroup } from "../lib/characters";
import { useCharacters } from "../lib/useCharacters";
import { classLabel, yearLabel } from "../lib/charView";

export default function ClassPage() {
  const { chars } = useCharacters();
  const [classes, setClasses] = useState<ClassGroup[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    loadClasses()
      .then((c) => alive && setClasses(c))
      .catch((e) => { if (alive) { setClasses([]); setError(e instanceof Error ? e.message : "Không tải được danh sách lớp"); } });
    return () => { alive = false; };
  }, []);

  const names = useMemo(() => new Map((chars ?? []).map((c) => [c.slug, c.nameEn])), [chars]);
  const byYear = useMemo(() => {
    const m = new Map<string, ClassGroup[]>();
    for (const g of classes ?? []) m.set(g.year, [...(m.get(g.year) ?? []), g]);
    return [...m.entries()];
  }, [classes]);

  return (
    <section>
      <PageLoading loading={classes === null} />
      <h1>Class</h1>
      {error && <p role="alert" className="error">{error}</p>}
      {classes === null && <p className="muted">Đang tải…</p>}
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
