import { act, render, screen } from "@testing-library/react";
import LoadingScreen from "../../src/components/LoadingScreen";
import { createRunner3D } from "../../src/lib/runner3d";

const reduced = vi.hoisted(() => ({ value: false }));
vi.mock("framer-motion", async (orig) => ({
  ...(await orig<typeof import("framer-motion")>()),
  useReducedMotion: () => reduced.value,
}));
vi.mock("../../src/lib/runner3d", () => ({ createRunner3D: vi.fn() }));
const create = vi.mocked(createRunner3D);

describe("LoadingScreen", () => {
  beforeEach(() => { reduced.value = false; create.mockReset().mockReturnValue(null); });

  it("shows the 3D runner and Đang tải…", () => {
    const runner = { draw: vi.fn(), dispose: vi.fn() };
    create.mockReturnValue(runner);
    render(<LoadingScreen visible />);
    expect(screen.getByRole("status")).toHaveTextContent("Đang tải…");
    expect(document.querySelector("canvas.runner-canvas")).toBeInTheDocument();
    expect(document.querySelector("img.runner")).not.toBeInTheDocument();
    expect(runner.draw).toHaveBeenCalled();
  });

  it("stops drawing and frees the 3D runner on unmount", () => {
    const runner = { draw: vi.fn(), dispose: vi.fn() };
    create.mockReturnValue(runner);
    const cancel = vi.spyOn(window, "cancelAnimationFrame");
    render(<LoadingScreen visible />).unmount();
    expect(cancel).toHaveBeenCalled();
    expect(runner.dispose).toHaveBeenCalledTimes(1);
    cancel.mockRestore();
  });

  it("falls back to the picture without WebGL", () => {
    render(<LoadingScreen visible />);
    const img = document.querySelector("img.runner") as HTMLImageElement;
    expect(img.getAttribute("src")).toContain("loading/runner.webp");
    expect(img).toHaveClass("runner-anim");
    expect(document.querySelector("canvas")).not.toBeInTheDocument();
  });

  it("goes back to the picture when the WebGL context is lost", () => {
    create.mockReturnValue({ draw: vi.fn(), dispose: vi.fn() });
    render(<LoadingScreen visible />);
    act(() => { document.querySelector("canvas")!.dispatchEvent(new Event("webglcontextlost")); });
    expect(document.querySelector("canvas")).not.toBeInTheDocument();
    expect(document.querySelector("img.runner")).toBeInTheDocument();
  });

  it("renders nothing when not visible", () => {
    render(<LoadingScreen visible={false} />);
    expect(screen.queryByText("Đang tải…")).not.toBeInTheDocument();
  });

  it("with reduced motion, shows a still picture and never starts 3D", () => {
    reduced.value = true;
    render(<LoadingScreen visible />);
    expect(document.querySelector("img.runner")).not.toHaveClass("runner-anim");
    expect(create).not.toHaveBeenCalled();
  });
});
