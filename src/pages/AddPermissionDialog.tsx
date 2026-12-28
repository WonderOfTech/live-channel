import { useEffect, useRef, useState } from "react";
import Modal from "../components/Modal";
import { useRequirePasscode } from "../components/PasscodeDialog";
import { ApiError, uploadProof, upsertArtist } from "../lib/api";
import { MAX_FILES, compressImage, validateImage } from "../lib/image";
import { parseProfileUrl } from "../../supabase/functions/_shared/tweet.ts";

const NAME_KEY = "lyc.myName";
const readName = () => { try { return localStorage.getItem(NAME_KEY) ?? ""; } catch { return ""; } };

type Item = { id: number; file: File; preview: string };
type Stage = "idle" | "compress" | "upload";
let nextId = 1;

export default function AddPermissionDialog({ onDone }: { onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [me, setMe] = useState(readName);
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState("");
  const [stage, setStage] = useState<Stage>("idle");
  const [progress, setProgress] = useState(0);
  const itemsRef = useRef<Item[]>([]);
  itemsRef.current = items;
  const requirePasscode = useRequirePasscode();

  useEffect(() => () => itemsRef.current.forEach((i) => URL.revokeObjectURL(i.preview)), []);

  const clearItems = () => { itemsRef.current.forEach((i) => URL.revokeObjectURL(i.preview)); setItems([]); };
  const close = () => {
    if (stage !== "idle") return;
    setOpen(false); setUrl(""); setName(""); setNote(""); setError(""); clearItems();
  };

  const addFiles = (list: File[]) => {
    if (list.length === 0) return;
    const bad = list.map(validateImage).find(Boolean);
    if (bad) { setError(bad); return; }
    if (itemsRef.current.length + list.length > MAX_FILES) { setError(`Chỉ được chọn tối đa ${MAX_FILES} ảnh`); return; }
    setError("");
    setItems((cur) => [...cur, ...list.map((file) => ({ id: nextId++, file, preview: URL.createObjectURL(file) }))]);
  };
  const remove = (id: number) => setItems((cur) => {
    cur.filter((i) => i.id === id).forEach((i) => URL.revokeObjectURL(i.preview));
    return cur.filter((i) => i.id !== id);
  });

  const onPaste = (e: React.ClipboardEvent) => {
    const files = Array.from(e.clipboardData?.files ?? []).filter((f) => f.type.startsWith("image/"));
    if (files.length) { e.preventDefault(); addFiles(files); }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!parseProfileUrl(url)) {
      setError("Hãy nhập link trang cá nhân của artist (ví dụ https://x.com/ten_artist), không phải link bài đăng");
      return;
    }
    const noImages = items.length === 0;
    if (noImages && note.trim()) {
      setError("Ghi chú được lưu kèm ảnh minh chứng. Hãy thêm ảnh hoặc xóa ghi chú.");
      return;
    }
    if (!(await requirePasscode())) return;
    if (noImages) {
      // No proof images: just create (or update) the artist entry.
      try {
        setStage("upload");
        await upsertArtist(url.trim(), name.trim() || undefined, me.trim() || undefined);
        try { localStorage.setItem(NAME_KEY, me.trim()); } catch { /* storage unavailable */ }
        setStage("idle");
        setOpen(false); setUrl(""); setName(""); setNote("");
        onDone();
      } catch (err) {
        setStage("idle");
        setError(err instanceof ApiError || err instanceof Error ? err.message : "Có lỗi xảy ra");
      }
      return;
    }
    try {
      setStage("compress"); setProgress(0);
      const blobs: Blob[] = [];
      for (const it of items) {
        blobs.push(await compressImage(it.file));
        setProgress((p) => p + 1);
      }
      setStage("upload");
      if (name.trim()) await upsertArtist(url.trim(), name.trim(), me.trim() || undefined);
      const form = new FormData();
      form.set("artistUrl", url.trim());
      form.set("note", note.trim());
      form.set("uploadedBy", me.trim());
      blobs.forEach((b, i) => {
        const base = items[i].file.name.replace(/\.[^.]+$/, "") || "proof";
        const ext = b.type === "image/webp" ? "webp" : b.type === "image/png" ? "png" : "jpg";
        form.append("files", b, `${base}.${ext}`);
      });
      await uploadProof(form);
      try { localStorage.setItem(NAME_KEY, me.trim()); } catch { /* storage unavailable */ }
      setStage("idle");
      setOpen(false); setUrl(""); setName(""); setNote(""); clearItems();
      onDone();
    } catch (err) {
      setStage("idle");
      setError(err instanceof ApiError || err instanceof Error ? err.message : "Có lỗi xảy ra");
    }
  };

  const busy = stage !== "idle";

  return (
    <>
      <button type="button" className="btn" onClick={() => setOpen(true)}>+ Thêm permission</button>
      <Modal open={open} title="Thêm permission" onClose={close}>
        <form onSubmit={submit} className="stack" onPaste={onPaste}>
          <label>
            Link X của artist
            <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://x.com/ten_artist" disabled={busy} />
          </label>
          <label>
            Tên hiển thị (không bắt buộc)
            <input value={name} maxLength={50} onChange={(e) => setName(e.target.value)} disabled={busy} />
          </label>
          <div
            className="dropzone"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); addFiles(Array.from(e.dataTransfer.files)); }}
          >
            <p>Kéo thả, dán (Ctrl+V) hoặc chọn ảnh minh chứng (không bắt buộc)</p>
            <label className="btn btn-ghost">
              Chọn ảnh
              <input
                type="file" accept="image/jpeg,image/png,image/webp" multiple hidden disabled={busy}
                onChange={(e) => { addFiles(Array.from(e.target.files ?? [])); e.target.value = ""; }}
              />
            </label>
          </div>
          {items.length > 0 && (
            <ul className="thumb-list">
              {items.map((it) => (
                <li key={it.id}>
                  <img src={it.preview} alt={`Xem trước ${it.file.name}`} />
                  <button type="button" className="btn btn-ghost" onClick={() => remove(it.id)} disabled={busy} aria-label={`Bỏ ${it.file.name}`}>×</button>
                </li>
              ))}
            </ul>
          )}
          <label>
            Ghi chú (phạm vi được phép, lưu kèm ảnh)
            <textarea rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} disabled={busy} />
          </label>
          <label>
            Tên người đăng
            <input value={me} maxLength={50} onChange={(e) => setMe(e.target.value)} disabled={busy} />
          </label>
          {busy && (
            <p role="status">
              {stage === "compress" ? `Đang nén ảnh… (${progress}/${items.length})` : items.length ? "Đang tải lên…" : "Đang lưu…"}
            </p>
          )}
          {error && <p role="alert" className="error">{error}</p>}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={close} disabled={busy}>Đóng</button>
            <button type="submit" className="btn" disabled={busy}>{items.length ? "Tải lên" : "Lưu"}</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
