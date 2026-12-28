import { useEffect, useRef, useState } from "react";
import PageLoading from "./PageLoading";
import { cachedWorklog, dayIndex, fetchWorklog, formatDayDate, EMPTY_MARK, ERROR_TEXT, type WorklogResult } from "../lib/schedule";

type Props = { now?: Date; fetchFn?: typeof fetch };

export default function TodayOnDuty({ now, fetchFn }: Props) {
  const [result, setResult] = useState<WorklogResult | null>(() => cachedWorklog(now ?? new Date()));
  const [version, setVersion] = useState(0);
  const forceRef = useRef(false);
  const [fallbackNow] = useState(() => new Date());
  const today = now ?? fallbackNow;
  const dateLabel = formatDayDate(today);

  useEffect(() => {
    let alive = true;
    setResult((prev) => prev ?? cachedWorklog(today));
    const force = forceRef.current;
    forceRef.current = false;
    fetchWorklog(today, fetchFn, { force }).then((r) => alive && setResult(r));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today.getTime(), fetchFn, version]);

  if (!result) {
    return (
      <section className="card on-duty">
        <h2>Hôm nay ai trực ({dateLabel})</h2>
        <PageLoading loading variant="text" label="Đang tải lịch hôm nay…" />
      </section>
    );
  }
  const idx = dayIndex(today);
  const items =
    result.status === "ok"
      ? result.data.slots.map((s) => ({ label: s.label, who: s.cells[idx]?.trim() ?? "" })).filter((s) => s.who && s.who !== EMPTY_MARK)
      : [];
  return (
    <section className="card on-duty">
      <h2>Hôm nay ai trực ({dateLabel})</h2>
      {result.status === "error" ? (
        <div className="stack" role="alert">
          <p className="error">{ERROR_TEXT}</p>
          <p className="muted">Chưa kết luận được hôm nay có lịch hay không vì chưa đọc được dữ liệu.</p>
          <p>
            <button className="btn btn-ghost" type="button" onClick={() => { forceRef.current = true; setVersion((v) => v + 1); }}>Thử tải lại</button>{" "}
            <a href="#/schedule">Mở trang Lịch</a>
          </p>
        </div>
      ) : result.status === "missing" ? (
        <div className="stack">
          <p>Chưa có lịch tuần này.</p>
          <p className="muted">Google Sheet chưa có tab lịch cho tuần hiện tại.</p>
          <p><a href="#/schedule">Mở trang Lịch</a></p>
        </div>
      ) : items.length === 0 ? (
        <div className="stack">
          <p>Chưa có lịch hôm nay.</p>
          <p className="muted">Chưa có tên người trực cho hôm nay; các ca còn trống có thể đăng ký ở trang Lịch.</p>
          <p><a href="#/schedule">Xem lịch / đăng ký ca</a></p>
        </div>
      ) : (
        <>
          <ol className="lanes">
            {items.map((s, i) => (
              <li key={`${s.label}-${i}`} className="lane">
                <span className="lane-gate">{s.label}</span>
                <span className="lane-who">{s.who}</span>
              </li>
            ))}
          </ol>
          <p><a href="#/schedule">Xem lịch cả tuần</a></p>
        </>
      )}
    </section>
  );
}
