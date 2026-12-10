import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import PageLoading from "../components/PageLoading";
import CharImage from "../components/CharImage";
import { useCharacters } from "../lib/useCharacters";
import { normalizeName } from "../lib/characters";

export default function Details() {
  const { chars, error } = useCharacters();
  const [q, setQ] = useState("");
  const [dorm, setDorm] = useState("");

  const dorms = useMemo(() => [...new Set((chars ?? []).map((c) => c.dorm).filter((d): d is string => !!d))].sort(), [chars]);
  const shown = useMemo(() => {
    const key = normalizeName(q);
    return (chars ?? []).filter((c) => {
      if (dorm && c.dorm !== dorm) return false;
      if (!key) return true;
      return normalizeName(c.nameEn).includes(key) || (c.nameJp ?? "").includes(q.trim());
    });
  }, [chars, q, dorm]);

  return (
    <section>
      <PageLoading loading={chars === null} />
      <h1>Details</h1>
      <div className="toolbar">
        <input type="search" role="searchbox" aria-label="Tìm nhân vật" placeholder="Tìm nhân vật…" value={q} onChange={(e) => setQ(e.target.value)} />
        <label>Ký túc xá{" "}
          <select value={dorm} onChange={(e) => setDorm(e.target.value)}>
            <option value="">Tất cả</option>
            {dorms.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </label>
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      {chars === null ? <p className="muted">Đang tải…</p>
        : shown.length === 0 ? <p className="muted">Không tìm thấy nhân vật nào.</p>
        : (
          <div className="char-grid">
            {shown.map((c) => (
              <Link key={c.slug} to={`/details/${c.slug}`} className="card char-card">
                <CharImage src={c.image} alt={c.nameEn} />
                <strong>{c.nameEn}</strong>
                {c.nameJp && <span className="muted">{c.nameJp}</span>}
              </Link>
            ))}
          </div>
        )}
    </section>
  );
}
