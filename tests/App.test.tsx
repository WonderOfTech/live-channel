import { render, screen } from "@testing-library/react";
import App from "../src/App";

const labels = ["Trang chủ", "News", "Permissions", "Details", "Class", "Lịch", "Wheelspin", "Giao diện"];

describe("App", () => {
  beforeEach(() => {
    window.location.hash = "";
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve({ ok: true, text: () => Promise.resolve("") })));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders all nav links", () => {
    render(<App />);
    for (const label of labels) {
      expect(screen.getByRole("link", { name: label })).toBeInTheDocument();
    }
  });

  it("navigating to #/schedule shows Lịch heading", async () => {
    window.location.hash = "#/schedule";
    render(<App />);
    expect(await screen.findByRole("heading", { level: 1, name: "Lịch" })).toBeInTheDocument();
    expect(document.title).toBe("Lịch | Kênh Live");
  });

  it("has a skip link and labelled main navigation", () => {
    render(<App />);
    expect(screen.getByRole("link", { name: /Bỏ qua menu/ })).toHaveAttribute("href", "#main-content");
    expect(screen.getByRole("navigation", { name: "Điều hướng chính" })).toBeInTheDocument();
    expect(document.title).toBe("Trang chủ | Kênh Live");
  });
});
