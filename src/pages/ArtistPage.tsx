import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import AddPostDialog from "../components/AddPostDialog";
import PageLoading from "../components/PageLoading";
import LockedImage from "../components/LockedImage";
import Modal from "../components/Modal";
import { useRequirePasscode } from "../components/PasscodeDialog";
import PostCard from "../components/PostCard";
import XTimeline from "../components/XTimeline";
import {
  ApiError, deleteItem, getArtist, listPosts, listProofs, type Artist, type Post, type Proof,
} from "../lib/api";
import { getPasscode } from "../lib/passcode";
import EditPermissionDialog from "./EditPermissionDialog";

export default function ArtistPage() {
  const { handle = "" } = useParams();
  const navigate = useNavigate();
  const requirePasscode = useRequirePasscode();
  const [artist, setArtist] = useState<Artist | null | undefined>(undefined);
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [postsError, setPostsError] = useState("");
  const [proofs, setProofs] = useState<Proof[] | null>(null);
  const [locked, setLocked] = useState(() => !getPasscode());
  const [proofError, setProofError] = useState("");
  const [proofLoadFailed, setProofLoadFailed] = useState(false);
  const [error, setError] = useState("");
  const [viewing, setViewing] = useState<number | null>(null);
  const [editingArtist, setEditingArtist] = useState(false);
  const [editingProof, setEditingProof] = useState<Proof | null>(null);
  const [version, setVersion] = useState(0);
  const reloadPosts = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let alive = true;
    setArtist(undefined);
    getArtist(handle)
      .then((a) => alive && setArtist(a))
      .catch((e) => { if (alive) { setArtist(null); setError(e instanceof Error ? e.message : "Không tải được artist"); } });
    return () => { alive = false; };
  }, [handle]);

  useEffect(() => {
    if (!artist) return;
    let alive = true;
    setPostsError("");
    listPosts("artist", artist.id)
      .then((p) => alive && setPosts(p))
      .catch((e) => { if (alive) { setPosts((prev) => prev ?? []); setPostsError(e instanceof Error ? e.message : "Không tải được bài đã dịch"); } });
    return () => { alive = false; };
  }, [artist, version]);

  const loadProofs = useCallback(async () => {
    setProofError("");
    setProofLoadFailed(false);
    try {
      setProofs(await listProofs(handle));
      setLocked(false);
    } catch (e) {
      const code = e instanceof ApiError ? e.code : "";
      if (code === "wrong" || code === "missing" || code === "locked") setLocked(true);
      setProofs([]);
      setProofLoadFailed(true);
      setProofError(e instanceof Error ? e.message : "Không tải được minh chứng");
    }
  }, [handle]);

  useEffect(() => {
    setProofs(null);
    if (artist && getPasscode()) void loadProofs();
    else setLocked(true);
  }, [artist, loadProofs]);

  const unlock = async () => {
    if (await requirePasscode()) await loadProofs();
  };

  const removeProof = async (p: Proof) => {
    if (!window.confirm("Xóa minh chứng này? Ảnh sẽ được chuyển vào Thùng rác.")) return;
    try {
      await deleteItem("permission_proofs", p.id);
      setViewing(null);
      await loadProofs();
    } catch (e) { setProofError(e instanceof Error ? e.message : "Có lỗi xảy ra"); }
  };

  const removeArtist = async () => {
    if (!artist || !window.confirm("Xóa artist này? Artist sẽ được chuyển vào Thùng rác.")) return;
    if (!(await requirePasscode())) return;
    try {
      await deleteItem("artists", artist.id);
      navigate("/permissions");
    } catch (e) {
      setError(e instanceof ApiError && e.code === "has_proofs"
        ? "Artist này vẫn còn minh chứng, hãy xóa hết minh chứng trước"
        : e instanceof Error ? e.message : "Có lỗi xảy ra");
    }
  };

  if (artist === undefined) return <section><h1>Artist</h1><PageLoading loading variant="text" label="Đang tải artist…" /></section>;
  if (artist === null) {
    return (
      <section>
        <p><Link to="/permissions">← Danh sách artist</Link></p>
        <p role="alert" className="error">{error || "Không tìm thấy artist này"}</p>
      </section>
    );
  }

  const current = viewing !== null ? proofs?.[viewing] : undefined;

  return (
    <section>
      <p><Link to="/permissions">← Danh sách artist</Link></p>
      <header className="artist-head">
        {artist.avatarUrl && <img className="avatar avatar-lg" src={artist.avatarUrl} alt={`Ảnh đại diện ${artist.displayName}`} />}
        <div>
          <h1>{artist.displayName}</h1>
          <p>
            <span className="muted">@{artist.handle}</span>{" "}
            <a href={artist.xUrl ?? `https://x.com/${artist.handle}`} target="_blank" rel="noreferrer noopener">Mở trên X</a>
          </p>
          {artist.addedBy && <p className="muted">Đăng bởi {artist.addedBy}</p>}
        </div>
        <div className="artist-actions">
          <button type="button" className="btn btn-ghost" onClick={() => setEditingArtist(true)}>Sửa</button>
          <button type="button" className="btn btn-ghost" onClick={removeArtist}>Xóa artist</button>
        </div>
      </header>
      {editingArtist && (
        <EditPermissionDialog
          artist={artist}
          onClose={() => setEditingArtist(false)}
          onSaved={(changes) => { setArtist({ ...artist, ...changes }); setEditingArtist(false); }}
        />
      )}
      {editingProof && (
        <EditPermissionDialog
          proof={editingProof}
          onClose={() => setEditingProof(null)}
          onSaved={() => { setEditingProof(null); void loadProofs(); }}
        />
      )}
      {error && <p role="alert" className="error">{error}</p>}

      <h2>Minh chứng permission</h2>
      {proofError && <p role="alert" className="error">{proofError}</p>}
      {locked ? (
        <LockedImage onUnlock={unlock} />
      ) : proofs === null ? (
        <PageLoading loading variant="cards" label="Đang tải minh chứng…" />
      ) : proofLoadFailed ? (
        <p><button type="button" className="btn" onClick={() => void loadProofs()}>Thử lại</button></p>
      ) : proofs.length === 0 ? (
        <p className="muted">Chưa có minh chứng nào.</p>
      ) : (
        <div className="proof-grid">
          {proofs.map((p, i) => (
            <figure key={p.id} className="proof-item">
              <LockedImage src={p.url} onOpen={() => setViewing(i)} />
              {p.uploadedBy && <figcaption className="muted">Đăng bởi {p.uploadedBy}</figcaption>}
            </figure>
          ))}
        </div>
      )}

      <Modal open={!!current} title="Ảnh minh chứng" onClose={() => setViewing(null)}>
        {current && (
          <div className="stack">
            <img className="lightbox-img" src={current.url} alt="Ảnh minh chứng phóng to" />
            {current.note && <p>{current.note}</p>}
            <small className="muted">
              {current.uploadedBy ? `${current.uploadedBy} · ` : ""}{new Date(current.createdAt).toLocaleString("vi-VN")}
            </small>
            <div className="modal-actions">
              <button
                type="button" className="btn btn-ghost" aria-label="Sửa minh chứng"
                onClick={() => { setViewing(null); setEditingProof(current); }}
              >Sửa</button>
              <button type="button" className="btn btn-ghost" onClick={() => removeProof(current)}>Xóa</button>
              <button type="button" className="btn" onClick={() => setViewing(null)}>Đóng</button>
            </div>
          </div>
        )}
      </Modal>

      <h2>Bài đã dịch</h2>
      <div className="news-layout">
        <div className="news-posts">
          <AddPostDialog source="artist" artistHandle={artist.handle} onAdded={reloadPosts} />
          {postsError && (
            <div className="card stack" role="alert">
              <p className="error">{postsError}</p>
              <button className="btn btn-ghost" type="button" onClick={reloadPosts}>Thử tải lại</button>
            </div>
          )}
          {posts === null ? (
            <PageLoading loading variant="list" label="Đang tải bài đã dịch…" />
          ) : posts.length === 0 ? (
            <p className="muted">Chưa có bài nào được lưu.</p>
          ) : (
            posts.map((p) => <PostCard key={p.id} post={p} onChanged={reloadPosts} />)
          )}
        </div>
        <aside className="news-timeline"><XTimeline key={artist.handle} handle={artist.handle} /></aside>
      </div>
    </section>
  );
}
