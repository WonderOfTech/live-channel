import { useState } from "react";
import Modal from "./Modal";
import { useRequirePasscode } from "./PasscodeDialog";
import { addPost, ApiError, previewPost, type AddPostBody, type Post, type PostPreview } from "../lib/api";

type Props = { source: Post["source"]; artistHandle?: string; onAdded: (post: Post) => void };

const NAME_KEY = "lyc.myName";
const readName = () => { try { return localStorage.getItem(NAME_KEY) ?? ""; } catch { return ""; } };

export default function AddPostDialog({ source, artistHandle, onAdded }: Props) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const [mediaUrls, setMediaUrls] = useState("");
  const [manual, setManual] = useState(false);
  const [preview, setPreview] = useState<PostPreview | null>(null);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const requirePasscode = useRequirePasscode();

  const reset = () => {
    setUrl(""); setText(""); setMediaUrls(""); setManual(false); setPreview(null); setError(""); setInfo("");
  };
  const close = () => { setOpen(false); reset(); };

  const baseBody = () => {
    const body: AddPostBody = { url: url.trim(), source, addedBy: readName() || undefined };
    if (artistHandle) body.artistHandle = artistHandle;
    return body;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(""); setInfo("");
    if (manual && !text.trim() && !mediaUrls.trim()) {
      setError("Hãy nhập nội dung hoặc link ảnh để lưu bài");
      return;
    }
    if (!(await requirePasscode())) return;
    setBusy(true);
    try {
      let post: Post;
      if (!manual && !preview) {
        const res = await previewPost(baseBody());
        if (!res.post) { setPreview(res.preview ?? null); return; }
        post = res.post; // already saved earlier
      } else {
        const body = baseBody();
        if (manual) body.manual = { text, mediaUrls: mediaUrls.split(/\s+/).filter(Boolean) };
        post = await addPost(body);
      }
      const dupe = Date.now() - Date.parse(post.createdAt) > 60_000;
      onAdded(post);
      if (dupe) { setInfo("Bài này đã có rồi"); setPreview(null); }
      else close();
    } catch (err) {
      const code = err instanceof ApiError ? err.code : "";
      if (code === "fetch_failed" || code === "tweet_unavailable") { setManual(true); setPreview(null); }
      setError(err instanceof Error ? err.message : "Có lỗi xảy ra");
    } finally {
      setBusy(false);
    }
  };

  const submitLabel = manual
    ? (busy ? "Đang lưu…" : "Lưu bài")
    : preview ? (busy ? "Đang lưu…" : "Lưu") : (busy ? "Đang tải…" : "Xem trước");

  return (
    <>
      <button type="button" className="btn" onClick={() => setOpen(true)}>Thêm bài</button>
      <Modal open={open} title="Thêm bài đăng" onClose={close}>
        <form onSubmit={submit} className="stack">
          <label>
            Link bài đăng X
            <input
              type="url" required value={url} placeholder="https://x.com/…/status/…"
              onChange={(e) => { setUrl(e.target.value); setPreview(null); }}
            />
          </label>
          {preview && (
            <div className="card post-preview" aria-label="Xem trước bài đăng">
              <strong>{preview.authorName} <span className="muted">@{preview.handle}</span></strong>
              {preview.text ? <p>{preview.text}</p> : <p className="muted">(Không có chữ)</p>}
              {preview.media.length > 0 && (
                <div className="media-grid">
                  {preview.media.map((m, i) => (
                    <img key={i} src={m.thumb || m.url} alt={m.type === "photo" ? "Ảnh trong bài" : "Video trong bài"} />
                  ))}
                </div>
              )}
            </div>
          )}
          {manual && (
            <>
              <label>
                Nội dung bài (nhập tay)
                <textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} />
              </label>
              <label>
                Link ảnh (mỗi dòng một link)
                <textarea rows={2} value={mediaUrls} onChange={(e) => setMediaUrls(e.target.value)} />
              </label>
            </>
          )}
          {error && <p role="alert" className="error">{error}</p>}
          {info && <p role="status">{info}</p>}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={close}>Đóng</button>
            <button type="submit" className="btn" disabled={busy}>{submitLabel}</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
