import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import NavBar from "../../src/components/NavBar";
import Settings from "../../src/pages/Settings";
import { PRESETS, useTheme } from "../../src/lib/theme";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useTheme", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute("style");
  });

  it("shares state between NavBar toggle and Settings", () => {
    render(
      <MemoryRouter>
        <NavBar />
        <Settings />
      </MemoryRouter>,
    );
    const toggle = screen.getByRole("button", { name: "Đổi chế độ sáng/tối" });
    // system -> light -> dark
    fireEvent.click(toggle);
    fireEvent.click(toggle);
    expect(screen.getByRole("radio", { name: "Tối" })).toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: /Night Rose/ }));
    const saved = JSON.parse(localStorage.getItem("lyc.theme")!);
    expect(saved.mode).toBe("dark");
    expect(saved.preset).toBe("nightRose");
    expect(document.documentElement.style.getPropertyValue("--color-bg")).toBe(PRESETS.nightRose.dark.background);
  });

  it("follows prefers-color-scheme in system mode", () => {
    let handler: ((e: { matches: boolean }) => void) | undefined;
    const mq = {
      matches: false,
      addEventListener: (_: string, h: typeof handler) => (handler = h),
      removeEventListener: () => {},
    };
    vi.stubGlobal("matchMedia", () => mq);
    renderHook(() => useTheme());
    expect(document.documentElement.style.getPropertyValue("--color-bg")).toBe(PRESETS.pinkRose.light.background);
    act(() => handler!({ matches: true }));
    expect(document.documentElement.style.getPropertyValue("--color-bg")).toBe(PRESETS.pinkRose.dark.background);
  });
});
