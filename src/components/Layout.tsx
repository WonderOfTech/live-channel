import { Suspense, useEffect } from "react";
import { AnimatePresence } from "framer-motion";
import { useLocation, useOutlet } from "react-router-dom";
import NavBar from "./NavBar";
import PageLoading from "./PageLoading";
import PageTransition from "./PageTransition";

const TITLES: [RegExp, string][] = [
  [/^\/$/, "Trang chủ"],
  [/^\/news/, "News"],
  [/^\/permissions\/.+/, "Artist"],
  [/^\/permissions/, "Permissions"],
  [/^\/details\/.+/, "Nhân vật"],
  [/^\/details/, "Details"],
  [/^\/class/, "Class"],
  [/^\/schedule/, "Lịch"],
  [/^\/wheelspin/, "Wheelspin"],
  [/^\/settings/, "Giao diện"],
  [/^\/trash/, "Thùng rác"],
];

export function titleForPath(pathname: string): string {
  const hit = TITLES.find(([re]) => re.test(pathname));
  return hit ? `${hit[1]} | Kênh Live` : "Kênh Live";
}

export default function Layout() {
  const { pathname } = useLocation();
  // useOutlet captures the element so the exiting page keeps its own content.
  const outlet = useOutlet();

  useEffect(() => {
    document.title = titleForPath(pathname);
  }, [pathname]);

  return (
    <>
      <a className="skip-link" href="#main-content">Bỏ qua menu, tới nội dung chính</a>
      <NavBar />
      <main className="page" id="main-content" tabIndex={-1}>
        <Suspense fallback={<PageLoading loading variant="cards" />}>
          <AnimatePresence mode="wait" initial={false}>
            <PageTransition key={pathname}>{outlet}</PageTransition>
          </AnimatePresence>
        </Suspense>
      </main>
    </>
  );
}
