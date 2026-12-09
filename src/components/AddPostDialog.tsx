import { useState } from "react";
import Modal from "./Modal";
import { useRequirePasscode } from "./PasscodeDialog";
import { ApiError, callFn, mapPost, type Post } from "../lib/api";

type Props = { source: Post["source"]; artistHandle?: string; onAdded: (post: Post) => void };

const NAME_KEY = "lyc.myName";
const readName = () => { try { return localStorage.getItem(NAME_KEY) ?? ""; } catch { return ""; } };

export default function AddPostDialog({ source, artistHandle, onAdded }: Props) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const [mediaUrls, setMediaUrls] = useState("");
  const [manual, setManual] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const requirePasscode = useRequirePasscode();

  const reset = () => { setUrl(""); setText(""); setMediaUrls(""); setManual(false); setError(""); setInfo(""); };
  const close = () => { setOpen(false); reset(); };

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
      const body: Record<string, unknown> = { url: url.trim(), source, addedBy: readName() || undefined };
      if (artistHandle) body.artistHandle = artistHandle;
      if (manual) {
        body.manual = { text, mediaUrls: mediaUrls.split(/\s+/).filter(Boolean) };
      }
      const res = await callFn<{ post: unknown }>("add-post", body);
      const post = mapPost(res.post);
      const dupe = Date.now() - Date.parse(post.createdAt) > 60_000;
      onAdded(post);
      if (dupe) { setInfo("Bài này đã có rồi"); }
      else close();
    } catch (err) {
      const code = err instanceof ApiError ? err.code : "";
      if (code === "fetch_failed" || code === "tweet_unavailable") setManual(true);
      setError(err instanceof Error ? err.message : "Có lỗi xảy ra");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" className="btn" onClick={() => setOpen(true)}>Thêm bài</button>
      <Modal open={open} title="Thêm bài đăng" onClose={close}>
        <form onSubmit={submit} className="stack">
          <label>
            Link bài đăng X
            <input type="url" required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://x.com/…/status/…" />
          </label>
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
            <button type="submit" className="btn" disabled={busy}>{busy ? "Đang lưu…" : "Lưu bài"}</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
