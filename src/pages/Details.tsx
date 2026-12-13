import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import PageLoading from "../components/PageLoading";
import CharImage from "../components/CharImage";
import { useCharacters } from "../lib/useCharacters";
import { normalizeName } from "../lib/characters";
import { dormLabel } from "../lib/charView";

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
        {dorms.length > 0 && (
          <div className="name-filter">
            <span className="name-filter-label" id="dorm-filter-label">Ký túc xá</span>
            <div className="chip-group" role="radiogroup" aria-labelledby="dorm-filter-label">
              {["", ...dorms].map((d) => {
                const { name, note } = d ? dormLabel(d) : { name: "Tất cả", note: undefined };
                return (
                  <button
                    key={d || "all"}
                    type="button"
                    role="radio"
                    aria-checked={dorm === d}
                    title={note ? d : undefined}
                    className={`chip${dorm === d ? " chip-active" : ""}`}
                    onClick={() => setDorm(d)}
                  >
                    {name}
                    {note && <>{" "}<span className="chip-note">({note})</span></>}
                  </button>
                );
              })}
            </div>
          </div>
        )}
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
