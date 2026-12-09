import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Runner from "./Runner";

interface Props {
  visible: boolean;
  label?: string;
}

export default function LoadingScreen({ visible, label = "Đang tải…" }: Props) {
  const reduced = useReducedMotion();
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="loading-screen"
          role="status"
          aria-live="polite"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0 : 0.25 }}
        >
          <Runner />
          <div className="loading-bar" aria-hidden="true">
            <span className={reduced ? "" : "loading-bar-fill"} />
          </div>
          <p className="loading-label">{label}</p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
