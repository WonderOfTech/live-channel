import { useEffect, useMemo, useState } from "react";
import PageLoading from "../components/PageLoading";
import {
  SHEET_URL, EMPTY_MARK, ERROR_TEXT, collectNames, currentSlotIndex, dayIndex, fetchWorklog, weekStart,
  type WorklogResult,
} from "../lib/schedule";

const NAME_KEY = "lyc.myName";

type Props = { now?: Date; fetchFn?: typeof fetch };

function readName(): string {
  try { return localStorage.getItem(NAME_KEY) ?? ""; } catch { return ""; }
}

export default function Schedule({ now, fetchFn }: Props) {
  const [today] = useState(() => now ?? new Date());
  const [anchor, setAnchor] = useState(today);
  const [result, setResult] = useState<WorklogResult | null>(null);
  const [myName, setMyName] = useState(readName);

  useEffect(() => {
    let alive = true;
    setResult(null);
    fetchWorklog(anchor, fetchFn).then((r) => alive && setResult(r));
    return () => { alive = false; };
  }, [anchor, fetchFn]);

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

  return (
    <section className="page schedule">
      <PageLoading loading={!result} />
      <h1>Lịch</h1>
      <div className="schedule-controls">
        <button className="btn" type="button" onClick={() => shift(-7)}>◀ Tuần trước</button>
        <button className="btn" type="button" onClick={() => shift(7)}>Tuần sau ▶</button>
        <a href={SHEET_URL} target="_blank" rel="noopener noreferrer">Mở Google Sheet</a>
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
      {!result && <p>Đang tải lịch…</p>}
      {result?.status === "missing" && <p>Chưa có lịch tuần này</p>}
      {result?.status === "error" && <p>{ERROR_TEXT}</p>}
      {data && (
        <>
          <p className="muted">{data.title}</p>
          <div className="table-wrap">
            <table className="worklog">
              <thead>
                <tr>
                  <th scope="col">Khung giờ / Ca</th>
                  {data.days.map((d, i) => (
                    <th key={i} scope="col" className={i === todayCol ? "today" : undefined}>{d}</th>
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
                        const cls = [i === todayCol ? "today" : "", c === EMPTY_MARK ? "muted" : ""].filter(Boolean).join(" ");
                        return <td key={i} className={cls || undefined}>{c}</td>;
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {data.umaday && <p>Umaday của tuần này: <strong>{data.umaday}</strong></p>}
        </>
      )}
    </section>
  );
}
