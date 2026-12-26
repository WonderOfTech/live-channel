import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import CharImage from "../components/CharImage";
import PageLoading from "../components/PageLoading";
import Wheel from "../components/Wheel";
import { listArtists } from "../lib/api";
import { loadCharacters } from "../lib/characters";
import {
  activeEntries, addName, indexAt, loadWheel, randomIndex, recordSpin, removeEntry, removedCount,
  saveWheel, targetRotation, type WheelEntry, type WheelKind, type WheelMode, type WheelState,
} from "../lib/wheel";
import { matchesSearch } from "../lib/search";

const SPIN_MS = 5000;
/** How long the winning slice stays visible before it leaves the wheel. */
const HOLD_MS = 1500;

const KINDS: { kind: WheelKind; label: string }[] = [
  { kind: "artist", label: "Quay artist" },
  { kind: "uma", label: "Quay uma" },
];
const MODES: { mode: WheelMode; label: string }[] = [
  { mode: "keep", label: "Giữ tên vừa trúng" },
  { mode: "remove", label: "Bỏ tên vừa trúng" },
];

async function loadBase(kind: WheelKind): Promise<WheelEntry[]> {
  if (kind === "artist") {
    return (await listArtists()).map((a) => ({
      id: `artist:${a.id}`, name: a.displayName, detail: `@${a.handle}`, image: a.avatarUrl ?? undefined,
    }));
  }
  return (await loadCharacters()).map((c) => ({ id: `uma:${c.slug}`, name: c.nameEn, image: c.image }));
}

const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;

const formatTime = (iso: string) =>
  new Date(iso).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export default function Wheelspin() {
  const [kind, setKind] = useState<WheelKind>("artist");
  const [spinning, setSpinning] = useState(false);
  return (
    <section>
      <h1>Wheelspin</h1>
      <div className="chip-group wheel-kinds" role="group" aria-label="Chọn vòng quay">
        {KINDS.map((k) => (
          <button
            key={k.kind} type="button" className={`chip ${kind === k.kind ? "chip-active" : ""}`}
            aria-pressed={kind === k.kind} disabled={spinning} onClick={() => setKind(k.kind)}
          >
            {k.label}
          </button>
        ))}
      </div>
      <WheelPanel key={kind} kind={kind} spinning={spinning} setSpinning={setSpinning} />
    </section>
  );
}

type PanelProps = { kind: WheelKind; spinning: boolean; setSpinning: (v: boolean) => void };

function WheelPanel({ kind, spinning, setSpinning }: PanelProps) {
  const [base, setBase] = useState<WheelEntry[] | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<WheelState>(() => loadWheel(kind));
  // While set, the wheel keeps showing the list the spin started with.
  const [frozen, setFrozen] = useState<WheelEntry[] | null>(null);
  const [passing, setPassing] = useState("");
  const [result, setResult] = useState<WheelEntry | null>(null);
  const [draft, setDraft] = useState("");
  const [listQuery, setListQuery] = useState("");
  const [note, setNote] = useState("");
  const wheelRef = useRef<SVGSVGElement>(null);
  const rotation = useRef(0);
  const raf = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    let alive = true;
    setError("");
    loadBase(kind)
      .then((b) => alive && setBase(b))
      .catch((e) => { if (alive) { setBase((prev) => prev ?? []); setError(e instanceof Error ? e.message : "Không tải được danh sách"); } });
    return () => { alive = false; };
  }, [kind, version]);

  useEffect(() => saveWheel(kind, state), [kind, state]);
  useEffect(() => () => { cancelAnimationFrame(raf.current); clearTimeout(timer.current); }, []);

  const entries = useMemo(() => (base ? activeEntries(base, state) : []), [base, state]);
  // Search only filters the side list for readability; the wheel itself
  // always spins over every participant in `entries`.
  const shownEntries = useMemo(
    () => entries.filter((e) => matchesSearch(listQuery, e.name, e.detail)),
    [entries, listQuery],
  );
  const offWheel = base ? removedCount(base, state) : 0;
  const busy = spinning || frozen !== null;

  const rotateTo = (deg: number) => {
    rotation.current = deg;
    if (wheelRef.current) wheelRef.current.style.transform = `rotate(${deg}deg)`;
  };

  function finish(winner: WheelEntry) {
    setState((s) => recordSpin(s, winner, new Date().toISOString()));
    setResult(winner);
    setSpinning(false);
    timer.current = setTimeout(() => setFrozen(null), state.mode === "remove" ? HOLD_MS : 0);
  }

  function spin() {
    if (busy || entries.length === 0) return;
    const n = entries.length;
    // The winner is drawn first; the animation only travels to it.
    const index = randomIndex(n);
    const from = rotation.current % 360;
    const to = targetRotation(from, index, n, 6, 0.15 + Math.random() * 0.7);
    setNote("");
    setResult(null);
    setFrozen(entries);
    if (reducedMotion()) {
      rotateTo(to);
      finish(entries[index]);
      return;
    }
    setSpinning(true);
    let start: number | null = null;
    const tick = (now: number) => {
      start ??= now;
      const t = Math.min(1, (now - start) / SPIN_MS);
      const deg = from + (to - from) * (1 - (1 - t) ** 4);
      rotateTo(deg);
      if (t < 1) {
        setPassing(entries[indexAt(deg, n)].name);
        raf.current = requestAnimationFrame(tick);
      } else finish(entries[index]);
    };
    raf.current = requestAnimationFrame(tick);
  }

  function submitName(e: FormEvent) {
    e.preventDefault();
    if (!base || !draft.trim()) return;
    const next = addName(base, state, draft);
    if (!next) { setNote("Tên này đã có trên vòng quay."); return; }
    setState(next);
    setDraft("");
    setNote("");
  }

  function clearHistory() {
    if (window.confirm("Xóa toàn bộ lịch sử của vòng quay này?")) setState((s) => ({ ...s, history: [] }));
  }

  return (
    <>
      {error && (
        <div className="card stack" role="alert">
          <p className="error">{error}</p>
          <button className="btn btn-ghost" type="button" onClick={() => setVersion((v) => v + 1)}>Thử tải lại</button>
        </div>
      )}
      <div className="wheel-layout">
        <div className="wheel-main">
          <div className="wheel-readout">
            {spinning ? <span className="wheel-name" aria-hidden="true">{passing}</span> : null}
            <div role="status">
              {result && (
                <div className="wheel-result">
                  {result.image && <CharImage key={result.id} className="wheel-result-img" src={result.image} alt="" />}
                  <div>
                    <span className="muted">Kết quả</span>
                    <strong className="wheel-name">{result.name}</strong>
                    {result.detail && <span className="muted">{result.detail}</span>}
                  </div>
                </div>
              )}
            </div>
            {!spinning && !result && (
              <span className="muted">
                {base === null ? "Đang tải danh sách…" : entries.length ? "Bấm Quay để bắt đầu" : "Vòng quay đang trống, hãy thêm tên."}
              </span>
            )}
          </div>
          <p className="muted" aria-live="polite">
            {base === null ? "Đang tải danh sách người tham gia…" : `${entries.length} người tham gia vòng quay`}
          </p>
          <button type="button" className="btn wheel-spin" onClick={spin} disabled={busy || entries.length === 0}>
            {spinning ? "Đang quay…" : "Quay"}
          </button>
          <div className="wheel-box">
            <span className="wheel-pointer" aria-hidden="true" />
            {base === null ? (
              <PageLoading loading variant="wheel" label="Đang tải vòng quay…" />
            ) : (
              <Wheel ref={wheelRef} entries={frozen ?? entries} />
            )}
          </div>
          <div className="chip-group" role="group" aria-label="Sau khi quay trúng">
            {MODES.map((m) => (
              <button
                key={m.mode} type="button" className={`chip ${state.mode === m.mode ? "chip-active" : ""}`}
                aria-pressed={state.mode === m.mode} disabled={busy}
                onClick={() => setState((s) => ({ ...s, mode: m.mode }))}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="wheel-side">
          <section className="card" aria-labelledby="wheel-list-title">
            <h2 id="wheel-list-title">Danh sách người tham gia ({entries.length})</h2>
            <label className="search-field">
              <span>Tìm người tham gia</span>
              <input
                type="search" placeholder="Tìm theo tên hoặc @handle…"
                value={listQuery} onChange={(e) => setListQuery(e.target.value)}
              />
            </label>
            {listQuery.trim() && (
              <p className="muted" aria-live="polite">
                Đang hiện {shownEntries.length}/{entries.length} người tham gia. Tìm kiếm chỉ lọc danh sách này, vòng quay vẫn gồm đủ {entries.length} người.{" "}
                <button type="button" className="btn btn-ghost" onClick={() => setListQuery("")}>Xóa bộ lọc</button>
              </p>
            )}
            <form className="wheel-add" onSubmit={submitName}>
              <input
                aria-label="Tên muốn thêm" placeholder="Thêm tên" maxLength={60} value={draft}
                onChange={(e) => { setDraft(e.target.value); setNote(""); }}
              />
              <button type="submit" className="btn" disabled={busy || base === null || !draft.trim()}>Thêm</button>
            </form>
            {note && <p role="alert" className="error">{note}</p>}
            {shownEntries.length === 0 && base !== null && (
              <p className="muted">{entries.length === 0 ? "Chưa có người tham gia nào." : `Không có người tham gia nào khớp với “${listQuery.trim()}”.`}</p>
            )}
            <ul className="wheel-list">
              {shownEntries.map((e) => (
                <li key={e.id}>
                  <span>{e.name}{e.detail && <small className="muted"> {e.detail}</small>}</span>
                  <button
                    type="button" className="wheel-remove" aria-label={`Bỏ ${e.name}`} disabled={busy}
                    onClick={() => setState((s) => removeEntry(s, e))}
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
            {offWheel > 0 && (
              <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setState((s) => ({ ...s, removed: [] }))}>
                Khôi phục {offWheel} tên đã bỏ
              </button>
            )}
          </section>

          <section className="card" aria-labelledby="wheel-history-title">
            <h2 id="wheel-history-title">Lịch sử quay</h2>
            <p className="muted">
              Lịch sử quay, tên tự thêm và tên đã bỏ chỉ lưu trên thiết bị/trình duyệt này
              (localStorage), không dùng chung với thành viên khác và không gửi lên máy chủ.
            </p>
            {state.history.length === 0 ? <p className="muted">Chưa có lượt quay nào.</p> : (
              <>
                <ol className="wheel-list">
                  {state.history.map((h, i) => (
                    <li key={`${h.at}-${state.history.length - i}`}>
                      <span>{h.name}</span>
                      <time className="muted" dateTime={h.at}>{formatTime(h.at)}</time>
                    </li>
                  ))}
                </ol>
                <button type="button" className="btn btn-ghost" onClick={clearHistory}>Xóa lịch sử</button>
              </>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
