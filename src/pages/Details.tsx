import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import PageLoading from "../components/PageLoading";
import CharImage from "../components/CharImage";
import { useCharacters } from "../lib/useCharacters";
import { SOURCE_LABELS, dormLabel } from "../lib/charView";
import { matchesSearch } from "../lib/search";

export default function Details() {
  const { chars, error, reload } = useCharacters();
  const [q, setQ] = useState("");
  const [dorm, setDorm] = useState("");

  const dorms = useMemo(() => [...new Set((chars ?? []).map((c) => c.dorm).filter((d): d is string => !!d))].sort(), [chars]);
  const shown = useMemo(() => (chars ?? []).filter((c) => {
    if (dorm && c.dorm !== dorm) return false;
    if (!q.trim()) return true;
    return matchesSearch(q, c.nameEn, c.slug.replace(/-/g, " ")) || (c.nameJp ?? "").includes(q.trim());
  }), [chars, q, dorm]);
  // Source names actually present in the loaded data; the data file carries
  // no sync date, so none is shown rather than inventing one.
  const sourceNames = useMemo(
    () => [...new Set((chars ?? []).flatMap((c) => c.sources.map((x) => SOURCE_LABELS[x.name] ?? x.name)))],
    [chars],
  );
  const hasFilter = q.trim() !== "" || dorm !== "";
  const clearFilter = () => { setQ(""); setDorm(""); };

  return (
    <section>
      <h1>Details</h1>
      <p className="muted">Hồ sơ nhân vật Uma Musume. Tìm theo tên tiếng Anh (gõ không dấu cũng được) hoặc tên tiếng Nhật, lọc theo ký túc xá.</p>
      <div className="toolbar">
        <label className="search-field">
          <span>Tìm nhân vật</span>
          <input type="search" placeholder="Tìm nhân vật…" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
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
      {error && (
        <div className="card stack" role="alert">
          <p className="error">{error}</p>
          <button className="btn btn-ghost" type="button" onClick={reload}>Thử tải lại</button>
        </div>
      )}
      {chars !== null && (
        <p className="muted" role="status">Đang hiện {shown.length}/{chars.length} nhân vật</p>
      )}
      {chars === null ? <PageLoading loading variant="cards" label="Đang tải nhân vật…" />
        : shown.length === 0 ? (
          <div className="card stack">
            <p>Không tìm thấy nhân vật nào khớp bộ lọc hiện tại.</p>
            {hasFilter && <p><button className="btn btn-ghost" type="button" onClick={clearFilter}>Xóa bộ lọc</button></p>}
          </div>
        )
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
      {chars !== null && sourceNames.length > 0 && (
        <p className="muted">
          Dữ liệu nhân vật đồng bộ từ: {sourceNames.join(", ")}. Bản dữ liệu hiện tại không ghi ngày đồng bộ;
          tiểu sử trong hồ sơ giữ nguyên văn tiếng Anh từ nguồn, chưa dịch.
        </p>
      )}
    </section>
  );
}
