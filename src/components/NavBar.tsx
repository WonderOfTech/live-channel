import { useEffect, useRef } from "react";
import { NavLink, useLocation } from "react-router-dom";
import ThemeToggle from "./ThemeToggle";

// "Giao diện" stays a text item: on mobile the menu already scrolls
// horizontally with 44px targets (phase 2), and an icon-only settings
// button would be less discoverable for the team.
const links = [
  { to: "/", label: "Trang chủ", end: true, title: "Trang chủ" },
  { to: "/news", label: "News", title: "News — Tin tức Uma Musume" },
  { to: "/permissions", label: "Permissions", title: "Permissions — Permission của họa sĩ" },
  { to: "/details", label: "Details", title: "Details — Hồ sơ nhân vật" },
  { to: "/class", label: "Class", title: "Class — Danh sách lớp" },
  { to: "/schedule", label: "Lịch", title: "Lịch trực của team" },
  { to: "/wheelspin", label: "Wheelspin", title: "Wheelspin — Quay chọn ngẫu nhiên" },
  { to: "/settings", label: "Giao diện", title: "Giao diện — Màu sắc và hiển thị" },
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
        <NavLink key={l.to} to={l.to} end={l.end} title={l.title}>
          {l.label}
        </NavLink>
      ))}
      <ThemeToggle />
    </nav>
  );
}
