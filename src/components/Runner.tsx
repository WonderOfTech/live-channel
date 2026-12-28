import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { createRunner3D } from "../lib/runner3d";

const STRIDE_MS = 640;
const SIZE = 200;

/** "Mây", the loading mascot, running in 3D. The still picture shows for reduced motion or without WebGL. */
export default function Runner() {
  const reduced = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (reduced || !stage.current) return;
    // A fresh canvas per run: dispose() gives its context away for good, and StrictMode runs effects twice.
    const canvas = document.createElement("canvas");
    canvas.className = "runner-canvas";
    canvas.width = canvas.height = SIZE * Math.min(window.devicePixelRatio || 1, 2);
    const runner = createRunner3D(canvas);
    if (!runner) return;

    let frame = 0;
    const tick = (now: number) => {
      runner.draw((now % STRIDE_MS) / STRIDE_MS);
      frame = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      canvas.remove();
      setRunning(false);
    };
    canvas.addEventListener("webglcontextlost", stop);
    tick(performance.now());
    stage.current.append(canvas);
    setRunning(true);
    return () => {
      canvas.removeEventListener("webglcontextlost", stop);
      stop();
      runner.dispose();
    };
  }, [reduced]);

  return (
    <div className="runner-track" aria-hidden="true">
      <div className="runner-stage" ref={stage}>
        {!running && (
          <img
            className={reduced ? "runner" : "runner runner-anim"}
            src={import.meta.env.BASE_URL + "loading/runner.webp"}
            alt=""
            width={SIZE}
            height={SIZE}
          />
        )}
      </div>
      <div className={reduced ? "runner-ground" : "runner-ground runner-ground-moving"} />
    </div>
  );
}
