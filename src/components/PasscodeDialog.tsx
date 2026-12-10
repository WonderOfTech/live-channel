import { useCallback, useState } from "react";
import { createRoot } from "react-dom/client";
import Modal from "./Modal";
import { getPasscode, setPasscode } from "../lib/passcode";

type Props = { onSubmit: (p: string) => void; onCancel: () => void };

export function PasscodeDialog({ onSubmit, onCancel }: Props) {
  const [value, setValue] = useState("");
  return (
    <Modal open title="Nhập mã team" onClose={onCancel}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (value.trim()) onSubmit(value.trim());
        }}
      >
        <label>
          Mã team
          <input type="password" autoComplete="off" value={value} onChange={(e) => setValue(e.target.value)} />
        </label>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onCancel}>Hủy</button>
          <button type="submit" className="btn">Xác nhận</button>
        </div>
      </form>
    </Modal>
  );
}

let pending: Promise<boolean> | null = null;

/** Resolves true once a passcode is stored (asking via dialog if needed), false on cancel. */
export function useRequirePasscode(): () => Promise<boolean> {
  return useCallback(
    () => {
      if (getPasscode()) return Promise.resolve(true);
      if (pending) return pending;
      pending = new Promise<boolean>((resolve) => {
        const host = document.createElement("div");
        document.body.appendChild(host);
        const root = createRoot(host);
        const done = (ok: boolean) => {
          pending = null;
          resolve(ok);
          setTimeout(() => { root.unmount(); host.remove(); }, 250);
        };
        root.render(
          <PasscodeDialog
            onSubmit={(p) => { setPasscode(p); done(true); }}
            onCancel={() => done(false)}
          />,
        );
      });
      return pending;
    },
    [],
  );
}
