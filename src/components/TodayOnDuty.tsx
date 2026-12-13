import { useEffect, useState } from "react";
import { dayIndex, fetchWorklog, EMPTY_MARK, ERROR_TEXT, type WorklogResult } from "../lib/schedule";

type Props = { now?: Date; fetchFn?: typeof fetch };

export default function TodayOnDuty({ now, fetchFn }: Props) {
  const [result, setResult] = useState<WorklogResult | null>(null);
  const [fallbackNow] = useState(() => new Date());
  const today = now ?? fallbackNow;

  useEffect(() => {
    let alive = true;
    fetchWorklog(today, fetchFn).then((r) => alive && setResult(r));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today.getTime(), fetchFn]);

  if (!result) return <section className="card on-duty"><h2>Hôm nay ai trực</h2><p>Đang tải…</p></section>;
  const idx = dayIndex(today);
  const items =
    result.status === "ok"
      ? result.data.slots.map((s) => ({ label: s.label, who: s.cells[idx] })).filter((s) => s.who && s.who !== EMPTY_MARK)
      : [];
  return (
    <section className="card on-duty">
      <h2>Hôm nay ai trực</h2>
      {result.status === "error" ? (
        <p>{ERROR_TEXT}</p>
      ) : items.length === 0 ? (
        <p>Chưa có lịch hôm nay</p>
      ) : (
        <ol className="lanes">
          {items.map((s, i) => (
            <li key={`${s.label}-${i}`} className="lane">
              <span className="lane-gate">{s.label}</span>
              <span className="lane-who">{s.who}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
