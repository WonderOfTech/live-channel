import { render, screen } from "@testing-library/react";
import LoadingScreen from "../../src/components/LoadingScreen";

const reduced = vi.hoisted(() => ({ value: false }));
vi.mock("framer-motion", async (orig) => ({
  ...(await orig<typeof import("framer-motion")>()),
  useReducedMotion: () => reduced.value,
}));

describe("LoadingScreen", () => {
  beforeEach(() => { reduced.value = false; });

  it("renders runner image and Đang tải…", () => {
    render(<LoadingScreen visible />);
    expect(screen.getByText("Đang tải…")).toBeInTheDocument();
    const img = document.querySelector("img.runner") as HTMLImageElement;
    expect(img.getAttribute("src")).toContain("loading/runner.svg");
    expect(img).toHaveClass("runner-anim");
  });

  it("renders nothing when not visible", () => {
    render(<LoadingScreen visible={false} />);
    expect(screen.queryByText("Đang tải…")).not.toBeInTheDocument();
  });

  it("with reduced motion, runner has no animation class", () => {
    reduced.value = true;
    render(<LoadingScreen visible />);
    expect(document.querySelector("img.runner")).not.toHaveClass("runner-anim");
  });
});
