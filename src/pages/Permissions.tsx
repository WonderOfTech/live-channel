import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import PageLoading from "../components/PageLoading";
import AddPermissionDialog from "./AddPermissionDialog";
import { cachedArtists, listArtists, type Artist } from "../lib/api";
import { matchesSearch } from "../lib/search";

export default function Permissions() {
  const [artists, setArtists] = useState<Artist[] | null>(() => cachedArtists());
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let alive = true;
    if (version === 0 && cachedArtists()) return;
    setError("");
    listArtists(version > 0)
      .then((a) => alive && setArtists(a))
      .catch((e) => { if (alive) { setArtists([]); setError(e instanceof Error ? e.message : "Không tải được danh sách"); } });
    return () => { alive = false; };
  }, [version]);

  const shown = useMemo(() => {
    const query = q.trim().replace(/^@/, "");
    if (!query) return artists ?? [];
    return (artists ?? []).filter((a) => matchesSearch(query, a.displayName, a.handle));
  }, [artists, q]);

  return (
    <section>
      <h1>Permissions</h1>
      <p className="muted">Danh sách họa sĩ team theo dõi permission dùng tranh. Bấm vào thẻ để xem minh chứng xin phép và bài đã dịch của họa sĩ.</p>
      <div className="toolbar">
        <label className="search-field">
          <span>Tìm artist</span>
          <input
            type="search" placeholder="Tìm theo tên hoặc @handle"
            value={q} onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <AddPermissionDialog onDone={reload} />
      </div>
      <div className="legend" aria-label="Chú giải trạng thái">
        <span><span className="status-pill status-ok">Đã có minh chứng</span> đã lưu bằng chứng xin phép</span>
        <span><span className="status-pill status-none">Chưa có minh chứng</span> chưa lưu bằng chứng nào</span>
        <span>“N minh chứng” là số bằng chứng đã lưu; “Cập nhật” là ngày minh chứng mới nhất.</span>
      </div>
      {artists !== null && (
        <p className="muted" role="status">Đang hiện {shown.length}/{artists.length} họa sĩ</p>
      )}
      {error && (
        <div className="card stack" role="alert">
          <p className="error">{error}</p>
          <button className="btn btn-ghost" type="button" onClick={reload}>Thử tải lại</button>
        </div>
      )}
      {artists === null ? (
        <PageLoading loading variant="cards" label="Đang tải danh sách artist…" />
      ) : shown.length === 0 && !error ? (
        artists.length === 0 ? (
          <p className="muted">Chưa có artist nào.</p>
        ) : (
          <div className="card stack">
            <p>Không tìm thấy artist phù hợp với “{q.trim()}”.</p>
            <p><button className="btn btn-ghost" type="button" onClick={() => setQ("")}>Xóa bộ lọc</button></p>
          </div>
        )
      ) : (
        <div className="artist-grid">
          {shown.map((a) => (
            <Link key={a.id} to={`/permissions/${a.handle}`} className="card artist-card">
              {a.avatarUrl ? <img className="avatar" src={a.avatarUrl} alt="" loading="lazy" decoding="async" /> : <span className="avatar avatar-empty" aria-hidden="true" />}
              <strong>{a.displayName}</strong>
              <span className="muted">@{a.handle}</span>
              <span className={`status-pill ${a.proofCount > 0 ? "status-ok" : "status-none"}`}>
                {a.proofCount > 0 ? "Đã có minh chứng" : "Chưa có minh chứng"}
              </span>
              <span>{a.proofCount} minh chứng</span>
              {a.addedBy && <small className="muted">Đăng bởi {a.addedBy}</small>}
              {a.lastProofAt && <small className="muted">Cập nhật {new Date(a.lastProofAt).toLocaleDateString("vi-VN")}</small>}
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
