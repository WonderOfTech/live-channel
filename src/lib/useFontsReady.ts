import { useEffect, useState } from "react";

const FONTS_TIMEOUT_MS = 4000;

/** True once fonts are loaded, or after a safety timeout so a stalled request never blocks the app. */
export function useFontsReady(timeoutMs = FONTS_TIMEOUT_MS): boolean {
  const [ready, setReady] = useState(() => typeof document === "undefined" || !document.fonts);
  useEffect(() => {
    if (!document.fonts) return;
    let cancelled = false;
    const done = () => { if (!cancelled) setReady(true); };
    const timer = setTimeout(done, timeoutMs);
    document.fonts.ready.then(done, done);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [timeoutMs]);
  return ready;
}
