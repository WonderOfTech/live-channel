import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Settings from "../../src/pages/Settings";
import { PRESETS } from "../../src/lib/theme";

describe("Settings", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute("style");
  });

  it("clicking Night Rose card sets --color-bg on html", () => {
    render(<MemoryRouter><Settings /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: /Night Rose/ }));
    const bg = document.documentElement.style.getPropertyValue("--color-bg");
    expect(["light", "dark"].map((m) => PRESETS.nightRose[m as "light"].background)).toContain(bg);
    expect(JSON.parse(localStorage.getItem("lyc.theme")!).preset).toBe("nightRose");
  });

  it("reset button restores default", () => {
    render(<MemoryRouter><Settings /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: /Night Rose/ }));
    fireEvent.click(screen.getByRole("button", { name: "Khôi phục mặc định" }));
    expect(JSON.parse(localStorage.getItem("lyc.theme")!).preset).toBe("pinkRose");
  });
});

describe("Settings trash link", () => {
  it("links to /trash", () => {
    render(<MemoryRouter><Settings /></MemoryRouter>);
    expect(screen.getByRole("link", { name: "Thùng rác" })).toHaveAttribute("href", "/trash");
  });
});
