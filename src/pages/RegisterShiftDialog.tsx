import { useEffect, useMemo, useState } from "react";
import Modal from "../components/Modal";
import { useRequirePasscode } from "../components/PasscodeDialog";
import { ApiError, registerShift } from "../lib/api";
import { isFreeCell, type Worklog } from "../lib/schedule";

export type ShiftTarget = { day: number; slot: number };

type Props = {
  open: boolean;
  data: Worklog;
  tab: string;
  /** Days (Mon=0) that may still be signed up for. */
  openDays: number[];
  names: string[];
  defaultName: string;
  initial: ShiftTarget | null;
  onClose: () => void;
  onDone: (t: ShiftTarget, name: string) => void;
};

export default function RegisterShiftDialog({ open, data, tab, openDays, names, defaultName, initial, onClose, onDone }: Props) {
  const freeSlots = (day: number) => data.slots.map((s, i) => (isFreeCell(s.cells[day] ?? "") ? i : -1)).filter((i) => i >= 0);
  const firstDay = openDays.find((d) => freeSlots(d).length > 0) ?? openDays[0] ?? 0;

  const [name, setName] = useState(defaultName);
  const [day, setDay] = useState(firstDay);
  const [slot, setSlot] = useState(-1);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const requirePasscode = useRequirePasscode();

  useEffect(() => {
    if (!open) return;
    const d = initial?.day ?? firstDay;
    setDay(d);
    setSlot(initial?.slot ?? freeSlots(d)[0] ?? -1);
    setName((n) => n || defaultName);
    setError("");
  }, [open, initial]);

  const slots = useMemo(() => freeSlots(day), [data, day]);

  const pickDay = (d: number) => {
    setDay(d);
    const s = freeSlots(d);
    setSlot(s.includes(slot) ? slot : s[0] ?? -1);
  };

  const close = () => { if (!busy) onClose(); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const who = name.trim();
    if (!who) { setError("Hãy nhập tên của bạn"); return; }
    if (slot < 0) { setError("Ngày này không còn ca trống"); return; }
    if (!(await requirePasscode())) return;
    setBusy(true);
    try {
      await registerShift({ tab, day, slot: data.slots[slot].label, name: who });
      setBusy(false);
      onDone({ day, slot }, who);
    } catch (err) {
      setBusy(false);
      setError(err instanceof ApiError || err instanceof Error ? err.message : "Có lỗi xảy ra");
    }
  };

  return (
    <Modal open={open} title="Đăng ký ca trực" onClose={close}>
      <form onSubmit={submit}>
        <label>
          Tên của bạn
          <input value={name} onChange={(e) => setName(e.target.value)} list="shift-names" maxLength={50} autoComplete="off" />
          <datalist id="shift-names">{names.map((n) => <option key={n} value={n} />)}</datalist>
        </label>
        <label>
          Ngày
          <select value={day} onChange={(e) => pickDay(Number(e.target.value))}>
            {openDays.map((d) => <option key={d} value={d}>{data.days[d]}</option>)}
          </select>
        </label>
        <label>
          Khung giờ
          <select value={slot} onChange={(e) => setSlot(Number(e.target.value))} disabled={slots.length === 0}>
            {slots.length === 0 && <option value={-1}>Không còn ca trống</option>}
            {slots.map((i) => <option key={i} value={i}>{data.slots[i].label}</option>)}
          </select>
        </label>
        <p className="muted">Tên sẽ được ghi vào ô trống tương ứng trong Google Sheet (tab {tab}).</p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={close} disabled={busy}>Đóng</button>
          <button type="submit" className="btn" disabled={busy || slots.length === 0}>{busy ? "Đang ghi…" : "Đăng ký"}</button>
        </div>
      </form>
    </Modal>
  );
}
