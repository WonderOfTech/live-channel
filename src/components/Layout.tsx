import { AnimatePresence } from "framer-motion";
import { useLocation, useOutlet } from "react-router-dom";
import NavBar from "./NavBar";
import PageTransition from "./PageTransition";

export default function Layout() {
  const { pathname } = useLocation();
  // useOutlet captures the element so the exiting page keeps its own content.
  const outlet = useOutlet();
  return (
    <>
      <NavBar />
      <main className="page">
        <AnimatePresence mode="wait" initial={false}>
          <PageTransition key={pathname}>{outlet}</PageTransition>
        </AnimatePresence>
      </main>
    </>
  );
}
