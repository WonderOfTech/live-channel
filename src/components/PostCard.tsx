import { useState } from "react";
import { useRequirePasscode } from "./PasscodeDialog";
import { callFn, type Post } from "../lib/api";

const rtf = new Intl.RelativeTimeFormat("vi", { numeric: "always" });

export function relativeTime(iso: string, now = Date.now()): string {
  const diff = (Date.parse(iso) - now) / 1000;
  const abs = Math.abs(diff);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31536000], ["month", 2592000], ["day", 86400], ["hour", 3600], ["minute", 60],
  ];
  for (const [u, s] of units) if (abs >= s) return rtf.format(Math.trunc(diff / s), u);
  return "vừa xong";
}

type Props = { post: Post; onChanged: () => void };

export default function PostCard({ post, onChanged }: Props) {
  const requirePasscode = useRequirePasscode();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(post.textVi ?? "");
  const hasText = post.textOriginal.trim() !== "";

  const run = async (fn: () => Promise<unknown>) => {
    setError("");
    if (!(await requirePasscode())) return;
    setBusy(true);
    try { await fn(); }
    catch (e) { setError(e instanceof Error ? e.message : "Có lỗi xảy ra"); }
    finally { setBusy(false); onChanged(); }
  };

  const retranslate = () => run(() => callFn("retranslate-post", { id: post.id }));
  const saveEdit = () => run(async () => {
    await callFn("retranslate-post", { id: post.id, textVi: draft });
    setEditing(false);
  });
  const remove = () => {
    if (!window.confirm("Xóa bài này? Bài sẽ được chuyển vào Thùng rác.")) return;
    return run(() => callFn("delete-item", { table: "posts", id: post.id }));
  };

  const when = post.postedAt ?? post.createdAt;

  return (
    <article className="card post-card">
      <header className="post-head">
        {post.authorHandle && <strong>@{post.authorHandle}</strong>}
        <time dateTime={when} title={new Date(when).toLocaleString("vi-VN")}>{relativeTime(when)}</time>
        {post.addedBy && <span className="muted">Thêm bởi {post.addedBy}</span>}
        {post.tweetUrl && <a href={post.tweetUrl} target="_blank" rel="noreferrer noopener">Xem trên X</a>}
      </header>

      {post.media.length > 0 && (
        <div className="media-grid">
          {post.media.map((m, i) => (
            <a key={i} href={m.url} target="_blank" rel="noreferrer noopener">
              <img src={m.thumb || m.url} alt={m.type === "photo" ? "Ảnh trong bài" : "Video trong bài"} loading="lazy" decoding="async" />
            </a>
          ))}
        </div>
      )}

      {!hasText ? (
        <p className="muted">(Không có chữ)</p>
      ) : (
        <>
          {editing ? (
            <div className="stack">
              <label>
                Bản dịch tiếng Việt
                <textarea rows={4} value={draft} onChange={(e) => setDraft(e.target.value)} />
              </label>
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setEditing(false)}>Hủy</button>
                <button type="button" className="btn" disabled={busy || !draft.trim()} onClick={saveEdit}>Lưu bản dịch</button>
              </div>
            </div>
          ) : post.textVi ? (
            <p className="text-vi">{post.textVi}</p>
          ) : (
            <p className="muted">
              {post.translationStatus === "failed" ? "Chưa dịch được bài này" : "Đang chờ dịch…"}
            </p>
          )}
          <details className="text-original">
            <summary>Bản gốc</summary>
            <p>{post.textOriginal}</p>
          </details>
        </>
      )}

      {error && <p role="alert" className="error">{error}</p>}

      <footer className="post-actions">
        {hasText && (
          <>
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={retranslate}>Dịch lại</button>
            <button
              type="button" className="btn btn-ghost" disabled={busy}
              onClick={() => { setDraft(post.textVi ?? ""); setEditing(true); }}
            >Sửa bản dịch</button>
          </>
        )}
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={remove}>Xóa</button>
      </footer>
    </article>
  );
}
