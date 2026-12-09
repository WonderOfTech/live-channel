import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

export default function PageTransition({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  const y = reduced ? 0 : 12;
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reduced ? 0 : -12, transition: { duration: 0.15 } }}
      transition={{ duration: 0.3 }}
    >
      {children}
    </motion.div>
  );
}
