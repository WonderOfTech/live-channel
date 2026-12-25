import { NavLink } from "react-router-dom";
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
  return (
    <nav className="navbar">
      {links.map((l) => (
        <NavLink key={l.to} to={l.to} end={l.end}>
          {l.label}
        </NavLink>
      ))}
      <ThemeToggle />
    </nav>
  );
}
