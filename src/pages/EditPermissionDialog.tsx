import { useState } from "react";
import Modal from "../components/Modal";
import { useRequirePasscode } from "../components/PasscodeDialog";
import { editArtist, editProof, type Artist, type Proof } from "../lib/api";

type Props = { onClose: () => void } & (
  | { artist: Artist; proof?: undefined; onSaved: (changes: Pick<Artist, "displayName" | "addedBy">) => void }
  | { proof: Proof; artist?: undefined; onSaved: () => void }
);

/** Edits an artist entry or one proof image. Mount it to open, unmount it to close. */
export default function EditPermissionDialog(props: Props) {
  const { artist, proof, onClose } = props;
  const [text, setText] = useState((artist ? artist.displayName : proof.note) ?? "");
  const [by, setBy] = useState((artist ? artist.addedBy : proof.uploadedBy) ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const requirePasscode = useRequirePasscode();

  const close = () => { if (!busy) onClose(); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const value = text.trim();
    const poster = by.trim();
    if (artist && !value) { setError("Tên hiển thị không được để trống"); return; }
    if (!(await requirePasscode())) return;
    setBusy(true);
    try {
      if (props.artist) {
        await editArtist(props.artist.id, value, poster);
        props.onSaved({ displayName: value, addedBy: poster || null });
      } else {
        await editProof(props.proof.id, value, poster);
        props.onSaved();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Có lỗi xảy ra");
      setBusy(false);
    }
  };

  return (
    <Modal open title={artist ? "Sửa permission" : "Sửa minh chứng"} onClose={close}>
      <form onSubmit={submit} className="stack">
        {artist ? (
          <label>
            Tên hiển thị
            <input value={text} maxLength={50} onChange={(e) => setText(e.target.value)} disabled={busy} />
          </label>
        ) : (
          <label>
            Ghi chú (phạm vi được phép)
            <textarea rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} disabled={busy} />
          </label>
        )}
        <label>
          Tên người đăng
          <input value={by} maxLength={50} onChange={(e) => setBy(e.target.value)} disabled={busy} />
        </label>
        {error && <p role="alert" className="error">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={close} disabled={busy}>Hủy</button>
          <button type="submit" className="btn" disabled={busy}>{busy ? "Đang lưu…" : "Lưu"}</button>
        </div>
      </form>
    </Modal>
  );
}
