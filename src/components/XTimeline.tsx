import { useEffect, useRef, useState } from "react";

const SRC = "https://platform.twitter.com/widgets.js";
const DEFAULT_TIMEOUT_MS = 8000;
let loading: Promise<void> | null = null;

function loadWidgets(force = false): Promise<void> {
  if (force) {
    loading = null;
    document.querySelectorAll<HTMLScriptElement>(`script[src="${SRC}"]`).forEach((s) => s.remove());
  }
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = SRC;
      s.async = true;
      s.dataset.xTimeline = "true";
      s.onload = () => resolve();
      s.onerror = () => {
        // Do not cache a failed script forever: a later tab/retry must be able to try again.
        loading = null;
        s.remove();
        reject(new Error("Không tải được script của X"));
      };
      document.head.appendChild(s);
    });
  }
  return loading;
}

type Status = "loading" | "ready" | "failed";

export default function XTimeline({
  handle,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: {
  handle: string;
  timeoutMs?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setStatus("loading");
    let alive = true;
    let poll: number | undefined;
    let timeout: number | undefined;

    const fail = () => {
      if (!alive) return;
      if (poll) window.clearInterval(poll);
      loading = null;
      setStatus("failed");
    };
    const checkReady = () => {
      const iframe = ref.current?.querySelector("iframe");
      if (iframe && iframe.getBoundingClientRect().height > 0) {
        if (poll) window.clearInterval(poll);
        if (alive) setStatus("ready");
        return true;
      }
      return false;
    };

    loadWidgets(attempt > 0)
      .then(() => {
        if (!alive || !ref.current) return;
        const tw = (window as any).twttr;
        if (!tw?.widgets?.load) {
          fail();
          return;
        }
        tw.widgets.load(ref.current);
        if (!checkReady()) poll = window.setInterval(checkReady, 250);
      })
      .catch(fail);

    timeout = window.setTimeout(() => {
      if (!checkReady()) fail();
    }, timeoutMs);

    return () => {
      alive = false;
      if (poll) window.clearInterval(poll);
      if (timeout) window.clearTimeout(timeout);
    };
  }, [handle, timeoutMs, attempt]);

  const profileUrl = `https://x.com/${encodeURIComponent(handle)}`;

  return (
    <div className="x-timeline">
      <p className="muted">Timeline @{handle} trên X</p>
      {status === "failed" ? (
        <div className="card stack" role="alert">
          <p>Không tải được timeline nhúng của @{handle}. Có thể X hoặc trình chặn quảng cáo đang chặn nội dung nhúng.</p>
          <p>
            <a href={profileUrl} target="_blank" rel="noreferrer noopener">
              Mở @{handle} trên X
            </a>
          </p>
          <button className="btn btn-ghost" type="button" onClick={() => { setStatus("loading"); setAttempt((a) => a + 1); }}>
            Thử tải lại timeline
          </button>
        </div>
      ) : (
        <>
          <div ref={ref} key={`${handle}-${attempt}`}>
            <a className="twitter-timeline" data-height="600" href={`https://twitter.com/${encodeURIComponent(handle)}`}>
              Đang tải @{handle}…
            </a>
          </div>
          <p className="muted">
            {status === "loading" ? "Đang chờ X tải timeline. " : ""}
            <a href={profileUrl} target="_blank" rel="noreferrer noopener">
              Mở @{handle} trên X
            </a>
          </p>
        </>
      )}
    </div>
  );
}
