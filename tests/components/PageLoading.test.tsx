import { act, render, screen } from "@testing-library/react";
import PageLoading from "../../src/components/PageLoading";

describe("PageLoading", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("appears only after 300ms of loading", () => {
    render(<PageLoading loading />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(301); });
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("never appears when loading finishes quickly", () => {
    const { rerender } = render(<PageLoading loading />);
    act(() => { vi.advanceTimersByTime(100); });
    rerender(<PageLoading loading={false} />);
    act(() => { vi.advanceTimersByTime(500); });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
