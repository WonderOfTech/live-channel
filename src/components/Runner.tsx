import { useReducedMotion } from "framer-motion";

export default function Runner() {
  const reduced = useReducedMotion();
  return (
    <div className="runner-track" aria-hidden="true">
      <div className={reduced ? "runner-lane" : "runner-lane runner-run"}>
        <img
          className={reduced ? "runner" : "runner runner-anim"}
          src={import.meta.env.BASE_URL + "loading/runner.svg"}
          alt=""
          width={72}
          height={72}
        />
      </div>
    </div>
  );
}
