import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import PageLoading from "../components/PageLoading";
import AddPermissionDialog from "./AddPermissionDialog";
import { cachedArtists, listArtists, type Artist } from "../lib/api";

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
    const s = q.trim().toLowerCase().replace(/^@/, "");
    if (!s) return artists ?? [];
    return (artists ?? []).filter((a) => a.handle.toLowerCase().includes(s) || a.displayName.toLowerCase().includes(s));
  }, [artists, q]);

  return (
    <section>
      <h1>Permissions</h1>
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
      {error && (
        <div className="card stack" role="alert">
          <p className="error">{error}</p>
          <button className="btn btn-ghost" type="button" onClick={reload}>Thử tải lại</button>
        </div>
      )}
      {artists === null ? (
        <PageLoading loading variant="cards" label="Đang tải danh sách artist…" />
      ) : shown.length === 0 && !error ? (
        <p className="muted">{artists.length === 0 ? "Chưa có artist nào." : "Không tìm thấy artist phù hợp."}</p>
      ) : (
        <div className="artist-grid">
          {shown.map((a) => (
            <Link key={a.id} to={`/permissions/${a.handle}`} className="card artist-card">
              {a.avatarUrl ? <img className="avatar" src={a.avatarUrl} alt="" loading="lazy" decoding="async" /> : <span className="avatar avatar-empty" aria-hidden="true" />}
              <strong>{a.displayName}</strong>
              <span className="muted">@{a.handle}</span>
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
