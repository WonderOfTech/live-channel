import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Schedule from "../../src/pages/Schedule";
import TodayOnDuty from "../../src/components/TodayOnDuty";
import { fixtureRows } from "../fixtures/worklog";

const toCsv = (rows: string[][]) => rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
const okFetch = (body: string) =>
  vi.fn((_url: string) => Promise.resolve({ ok: true, text: () => Promise.resolve(body) } as Response));
const NOW = new Date(2026, 11, 9, 11, 0); // Wednesday 11:00

beforeEach(() => localStorage.clear());

describe("Schedule page", () => {
  it("renders heading immediately and the table after load", async () => {
    render(<Schedule now={NOW} fetchFn={okFetch(toCsv(fixtureRows)) as unknown as typeof fetch} />);
    expect(screen.getByRole("heading", { level: 1, name: "Lịch" })).toBeInTheDocument();
    expect(await screen.findByText("10h trưa")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Mở Google Sheet" })).toHaveAttribute(
      "href",
      "https://docs.google.com/spreadsheets/d/1w-RnsChsVtOMnlryi_hcmSSNGZt0vZUnhf5Z6Hkunag/edit",
    );
    expect(screen.getByRole("columnheader", { name: "Thứ 4" })).toHaveClass("today");
    expect(screen.getByText("10h trưa").closest("tr")).toHaveClass("current");
  });

  it("shows missing state", async () => {
    const other = [["Worklog 30/11/2026 - 06/12/2026"], ...fixtureRows.slice(1)];
    render(<Schedule now={NOW} fetchFn={okFetch(toCsv(other)) as unknown as typeof fetch} />);
    expect(await screen.findByText("Chưa có lịch tuần này")).toBeInTheDocument();
  });

  it("shows error state", async () => {
    render(<Schedule now={NOW} fetchFn={okFetch("<html></html>") as unknown as typeof fetch} />);
    expect(await screen.findByText("Không đọc được Google Sheet (kiểm tra quyền chia sẻ)")).toBeInTheDocument();
  });

  it("filters by my name and persists it; previous week refetches", async () => {
    const user = userEvent.setup();
    const f = okFetch(toCsv(fixtureRows));
    render(<Schedule now={NOW} fetchFn={f as unknown as typeof fetch} />);
    await screen.findByText("10h trưa");
    const group = screen.getByRole("radiogroup", { name: "Chỉ xem ca của" });
    expect(within(group).getByRole("radio", { name: "Tất cả" })).toHaveAttribute("aria-checked", "true");
    await user.click(within(group).getByRole("radio", { name: "Chrono" }));
    expect(within(group).getByRole("radio", { name: "Chrono" })).toHaveAttribute("aria-checked", "true");
    expect(localStorage.getItem("lyc.myName")).toBe("Chrono");
    const rows = screen.getAllByRole("row");
    expect(rows.some((r) => within(r).queryByText("7h sáng"))).toBe(false);
    expect(screen.getByText("10h trưa")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "◀ Tuần trước" }));
    expect(f).toHaveBeenCalledTimes(2);
    expect(String(f.mock.calls[1][0])).toContain(encodeURIComponent("30/11 - 06/12"));
  });
});

describe("TodayOnDuty", () => {
  it("lists today's slots", async () => {
    render(<TodayOnDuty now={NOW} fetchFn={okFetch(toCsv(fixtureRows)) as unknown as typeof fetch} />);
    expect(await screen.findByText(/Chrono/)).toBeInTheDocument();
    expect(screen.getByText(/Merlin/)).toBeInTheDocument();
  });
  it("shows sheet error message on error", async () => {
    render(<TodayOnDuty now={NOW} fetchFn={okFetch("<html>") as unknown as typeof fetch} />);
    expect(await screen.findByText("Không đọc được Google Sheet (kiểm tra quyền chia sẻ)")).toBeInTheDocument();
  });
});
