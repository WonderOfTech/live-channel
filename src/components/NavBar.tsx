import { useEffect, useRef } from "react";
import { NavLink, useLocation } from "react-router-dom";
import ThemeToggle from "./ThemeToggle";

const links = [
  { to: "/", label: "Trang chủ", end: true },
  { to: "/news", label: "News" },
  { to: "/permissions", label: "Permissions" },
  { to: "/details", label: "Details" },
  { to: "/class", label: "Class" },
  { to: "/schedule", label: "Lịch" },
  { to: "/wheelspin", label: "Wheelspin" },
  { to: "/settings", label: "Giao diện" },
];

export default function NavBar() {
  const navRef = useRef<HTMLElement>(null);
  const { pathname } = useLocation();

  // On mobile the menu scrolls horizontally; keep the current item in view.
  useEffect(() => {
    const active = navRef.current?.querySelector<HTMLElement>('a[aria-current="page"]');
    if (active && typeof active.scrollIntoView === "function") {
      active.scrollIntoView({ block: "nearest", inline: "center", behavior: "auto" });
    }
  }, [pathname]);

  return (
    <nav className="navbar" aria-label="Điều hướng chính" ref={navRef}>
      {links.map((l) => (
        <NavLink key={l.to} to={l.to} end={l.end}>
          {l.label}
        </NavLink>
      ))}
      <ThemeToggle />
    </nav>
  );
}
