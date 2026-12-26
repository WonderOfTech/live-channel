import { act, render, screen } from "@testing-library/react";
import PageLoading from "../../src/components/PageLoading";

describe("PageLoading", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("appears only after 200ms of loading", () => {
    render(<PageLoading loading />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(201); });
    const status = screen.getByRole("status");
    expect(status).toBeInTheDocument();
    expect(status).toHaveClass("skeleton");
    expect(status).not.toHaveClass("loading-screen");
    expect(status).toHaveTextContent("Đang tải dữ liệu…");
  });

  it("renders a table-shaped skeleton when asked", () => {
    render(<PageLoading loading variant="table" label="Đang tải lịch…" />);
    act(() => { vi.advanceTimersByTime(201); });
    expect(screen.getByRole("status")).toHaveClass("skeleton-table");
    expect(screen.getByRole("status")).toHaveTextContent("Đang tải lịch…");
  });

  it("never appears when loading finishes quickly", () => {
    const { rerender } = render(<PageLoading loading />);
    act(() => { vi.advanceTimersByTime(100); });
    rerender(<PageLoading loading={false} />);
    act(() => { vi.advanceTimersByTime(500); });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
