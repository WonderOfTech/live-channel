import { useEffect, useMemo, useRef, useState } from "react";
import PageLoading from "../components/PageLoading";
import {
  SHEET_URL, EMPTY_MARK, ERROR_TEXT, cachedWorklog, collectNames, currentSlotIndex, dayDate, dayIndex, fetchWorklog, formatDayDate,
  isFreeCell, isPastDay, weekStart, weekTabName, type WorklogResult,
} from "../lib/schedule";
import RegisterShiftDialog, { type ShiftTarget } from "./RegisterShiftDialog";

const NAME_KEY = "lyc.myName";

type Props = { now?: Date; fetchFn?: typeof fetch };

function readName(): string {
  try { return localStorage.getItem(NAME_KEY) ?? ""; } catch { return ""; }
}

export default function Schedule({ now, fetchFn }: Props) {
  const [today] = useState(() => now ?? new Date());
  const [anchor, setAnchor] = useState(today);
  const [result, setResult] = useState<WorklogResult | null>(() => cachedWorklog(today));
  const [myName, setMyName] = useState(readName);
  const [regOpen, setRegOpen] = useState(false);
  const [regTarget, setRegTarget] = useState<ShiftTarget | null>(null);
  const [notice, setNotice] = useState("");
  const [version, setVersion] = useState(0);
  const forceRef = useRef(false);

  useEffect(() => {
    let alive = true;
    setResult(cachedWorklog(anchor));
    setNotice("");
    const force = forceRef.current;
    forceRef.current = false;
    fetchWorklog(anchor, fetchFn, { force }).then((r) => alive && setResult(r));
    return () => { alive = false; };
  }, [anchor, fetchFn, version]);

  const shift = (days: number) => setAnchor((a) => new Date(a.getFullYear(), a.getMonth(), a.getDate() + days));
  const onName = (v: string) => {
    setMyName(v);
    try { localStorage.setItem(NAME_KEY, v); } catch { /* ignore */ }
  };

  const data = result?.status === "ok" ? result.data : null;
  const names = useMemo(() => (data ? collectNames(data) : []), [data]);
  const isThisWeek = weekStart(anchor).getTime() === weekStart(today).getTime();
  const todayCol = isThisWeek ? dayIndex(today) : -1;
  const currentIdx = data && isThisWeek ? currentSlotIndex(data.slots.map((s) => s.label), today.getHours()) : -1;
  const filter = myName && names.includes(myName) ? myName : "";
  const openDays = data ? data.days.map((d, i) => (d && !isPastDay(anchor, i, today) ? i : -1)).filter((i) => i >= 0) : [];
  const canRegister = (si: number, i: number) => openDays.includes(i) && isFreeCell(data?.slots[si].cells[i] ?? "-");

  const openRegister = (t: ShiftTarget | null) => { setRegTarget(t); setNotice(""); setRegOpen(true); };
  const onRegistered = (t: ShiftTarget, name: string) => {
    setRegOpen(false);
    setResult((r) => {
      if (r?.status !== "ok") return r;
      const slots = r.data.slots.map((s, si) =>
        si === t.slot ? { ...s, cells: s.cells.map((c, i) => (i === t.day ? name : c)) } : s);
      return { status: "ok", data: { ...r.data, slots } };
    });
    if (data) setNotice(`Đã đăng ký ${data.slots[t.slot].label} – ${data.days[t.day]} cho ${name}`);
  };

  return (
    <section className="page schedule">
      <h1>Lịch</h1>
      <div className="schedule-controls">
        <button className="btn" type="button" onClick={() => shift(-7)}>◀ Tuần trước</button>
        <button className="btn" type="button" onClick={() => shift(7)}>Tuần sau ▶</button>
        <a href={SHEET_URL} target="_blank" rel="noopener noreferrer">Mở Google Sheet</a>
        {data && openDays.length > 0 && (
          <button className="btn btn-ghost" type="button" onClick={() => openRegister(null)}>+ Đăng ký ca</button>
        )}
        {names.length > 0 && (
          <div className="name-filter">
            <span className="name-filter-label" id="name-filter-label">Chỉ xem ca của</span>
            <div className="chip-group" role="radiogroup" aria-labelledby="name-filter-label">
              {["", ...names].map((n) => (
                <button
                  key={n || "all"}
                  type="button"
                  role="radio"
                  aria-checked={filter === n}
                  className={`chip${filter === n ? " chip-active" : ""}`}
                  onClick={() => onName(n)}
                >
                  {n || "Tất cả"}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      {notice && <p className="notice" role="status">{notice}</p>}
      {!result && <PageLoading loading variant="table" label="Đang tải lịch…" />}
      {result?.status === "missing" && (
        <div className="card stack">
          <p>Chưa có lịch cho tuần đang xem.</p>
          <p className="muted">Google Sheet chưa có tab lịch cho tuần đang xem. Đây là trạng thái trống, không phải lỗi quyền chia sẻ.</p>
          <button className="btn btn-ghost" type="button" onClick={() => { forceRef.current = true; setVersion((v) => v + 1); }}>Thử tải lại</button>
        </div>
      )}
      {result?.status === "error" && (
        <div className="card stack" role="alert">
          <p className="error">{ERROR_TEXT}</p>
          <p className="muted">Chưa kết luận được tuần này có lịch hay không vì chưa đọc được dữ liệu.</p>
          <button className="btn btn-ghost" type="button" onClick={() => { forceRef.current = true; setVersion((v) => v + 1); }}>Thử tải lại</button>
        </div>
      )}
      {data && (
        <>
          <p className="muted">{data.title}</p>
          <p className="muted schedule-legend">
            Ô “+ Đăng ký” là ca còn trống từ hôm nay trở đi. “Không có ca” là ô “-” trong Google Sheet.
            “Đã qua” là ca trống của ngày đã qua. Cột Umaday là Chủ nhật.<span className="mobile-only"> Vuốt ngang để xem đủ các ngày; cột khung giờ được giữ cố định.</span>
          </p>
          <div className="table-wrap">
            <table className="worklog">
              <thead>
                <tr>
                  <th scope="col">Khung giờ / Ca</th>
                  {data.days.map((d, i) => (
                    <th
                      key={i}
                      scope="col"
                      className={i === todayCol ? "today" : undefined}
                      aria-current={i === todayCol ? "date" : undefined}
                      aria-label={`${d === "Umaday" ? "Umaday (Chủ nhật)" : d} ${formatDayDate(dayDate(anchor, i))}${i === todayCol ? " · Hôm nay" : ""}`}
                    >
                      <span>{d === "Umaday" ? "Umaday (Chủ nhật)" : d}</span>
                      <span className="day-date">{formatDayDate(dayDate(anchor, i))}{i === todayCol ? " · Hôm nay" : ""}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.slots.map((s, si) => {
                  if (filter && !s.cells.includes(filter)) return null;
                  return (
                    <tr key={si} className={si === currentIdx ? "current" : undefined}>
                      <th scope="row">{s.label}</th>
                      {s.cells.map((c, i) => {
                        const past = isPastDay(anchor, i, today);
                        const cls = [i === todayCol ? "today" : "", past ? "past" : "", c === EMPTY_MARK || c.trim() === "" ? "muted" : ""].filter(Boolean).join(" ");
                        if (canRegister(si, i)) {
                          return (
                            <td key={i} className={[cls, "free"].filter(Boolean).join(" ")}>
                              <button
                                type="button"
                                className="cell-register"
                                aria-label={`Đăng ký ${s.label} – ${data.days[i]}`}
                                onClick={() => openRegister({ day: i, slot: si })}
                              >
                                + Đăng ký
                              </button>
                            </td>
                          );
                        }
                        const label = c === EMPTY_MARK ? "Không có ca" : c.trim() === "" ? (past ? "Đã qua" : "Chưa ai đăng ký") : c;
                        return <td key={i} className={cls || undefined}>{label}</td>;
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {data.umaday && <p>Nhân vật Umaday của tuần này: <strong>{data.umaday}</strong></p>}
          <RegisterShiftDialog
            open={regOpen}
            data={data}
            tab={weekTabName(anchor)}
            openDays={openDays}
            names={names}
            defaultName={myName}
            initial={regTarget}
            onClose={() => setRegOpen(false)}
            onDone={onRegistered}
          />
        </>
      )}
    </section>
  );
}
