import { useCallback, useEffect, useState } from "react";
import { useRequirePasscode } from "../components/PasscodeDialog";
import { ApiError, listTrash, restoreItem, type TrashItem } from "../lib/api";
import { getPasscode } from "../lib/passcode";

const KIND: Record<TrashItem["table"], string> = { posts: "Bài đăng", permission_proofs: "Minh chứng", artists: "Artist" };

export default function Trash() {
  const requirePasscode = useRequirePasscode();
  const [items, setItems] = useState<TrashItem[] | null>(null);
  const [needPass, setNeedPass] = useState(() => !getPasscode());
  const [error, setError] = useState("");
  const [loadFailed, setLoadFailed] = useState(false);

  const load = useCallback(async () => {
    setError("");
    setLoadFailed(false);
    try {
      setItems(await listTrash());
      setNeedPass(false);
    } catch (e) {
      const code = e instanceof ApiError ? e.code : "";
      if (code === "wrong" || code === "missing" || code === "locked") setNeedPass(true);
      setItems(null);
      setLoadFailed(true);
      setError(e instanceof Error ? e.message : "Không tải được Thùng rác");
    }
  }, []);

  useEffect(() => { if (getPasscode()) void load(); }, [load]);

  const unlock = async () => { if (await requirePasscode()) await load(); };

  const restore = async (it: TrashItem) => {
    setError("");
    try {
      await restoreItem(it.table, it.id);
      setItems((cur) => (cur ?? []).filter((x) => x.id !== it.id));
    } catch (e) {
      setError(e instanceof ApiError && e.code === "artist_deleted"
        ? "Hãy khôi phục artist của minh chứng này trước"
        : e instanceof Error ? e.message : "Có lỗi xảy ra");
    }
  };

  return (
    <section>
      <h1>Thùng rác</h1>
      <p className="muted">Tự xóa vĩnh viễn sau 30 ngày</p>
      {error && <p role="alert" className="error">{error}</p>}
      {needPass ? (
        <p><button type="button" className="btn" onClick={unlock}>Nhập mã team để xem</button></p>
      ) : loadFailed ? (
        <p><button type="button" className="btn" onClick={() => void load()}>Thử lại</button></p>
      ) : items === null ? (
        <p className="muted">Đang tải…</p>
      ) : items.length === 0 ? (
        <p className="muted">Thùng rác trống.</p>
      ) : (
        <ul className="trash-list">
          {items.map((it) => (
            <li key={`${it.table}:${it.id}`} className="card">
              <div>
                <strong>{KIND[it.table]}</strong>: {it.label}
                <br /><small className="muted">Đã xóa {new Date(it.deletedAt).toLocaleString("vi-VN")}</small>
              </div>
              <button type="button" className="btn" onClick={() => restore(it)}>Khôi phục</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
