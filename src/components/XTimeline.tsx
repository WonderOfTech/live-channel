import { useEffect, useRef, useState } from "react";

const SRC = "https://platform.twitter.com/widgets.js";
let loading: Promise<void> | null = null;

function loadWidgets(): Promise<void> {
  if (!loading) {
    loading = new Promise((resolve) => {
      const s = document.createElement("script");
      s.src = SRC;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => resolve();
      document.head.appendChild(s);
    });
  }
  return loading;
}

export default function XTimeline({ handle }: { handle: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    let alive = true;
    loadWidgets().then(() => {
      const tw = (window as any).twttr;
      if (alive && ref.current) tw?.widgets?.load?.(ref.current);
    });
    const t = setTimeout(() => {
      if (alive && !ref.current?.querySelector("iframe")) setFailed(true);
    }, 5000);
    return () => { alive = false; clearTimeout(t); };
  }, [handle]);

  return (
    <div className="x-timeline" ref={ref} key={handle}>
      {failed ? (
        <a href={`https://x.com/${handle}`} target="_blank" rel="noreferrer noopener">Mở @{handle} trên X</a>
      ) : (
        <a className="twitter-timeline" data-height="600" href={`https://twitter.com/${handle}`}>
          Đang tải @{handle}…
        </a>
      )}
    </div>
  );
}
