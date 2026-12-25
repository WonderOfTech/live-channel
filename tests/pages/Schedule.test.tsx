import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Schedule from "../../src/pages/Schedule";
import TodayOnDuty from "../../src/components/TodayOnDuty";
import { fixtureRows } from "../fixtures/worklog";
import * as api from "../../src/lib/api";

vi.mock("../../src/lib/api", async () => {
  const actual = await vi.importActual<typeof import("../../src/lib/api")>("../../src/lib/api");
  return { ...actual, registerShift: vi.fn() };
});

const toCsv = (rows: string[][]) => rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
const okFetch = (body: string) =>
  vi.fn((_url: string) => Promise.resolve({ ok: true, text: () => Promise.resolve(body) } as Response));
const NOW = new Date(2026, 11, 9, 11, 0); // Wednesday 11:00

beforeEach(() => {
  localStorage.clear();
  vi.mocked(api.registerShift).mockReset();
});

describe("Schedule page", () => {
  it("renders heading immediately and the table after load", async () => {
    render(<Schedule now={NOW} fetchFn={okFetch(toCsv(fixtureRows)) as unknown as typeof fetch} />);
    expect(screen.getByRole("heading", { level: 1, name: "Lịch" })).toBeInTheDocument();
    expect(await screen.findByText("10h trưa")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Mở Google Sheet" })).toHaveAttribute(
      "href",
      "https://docs.google.com/spreadsheets/d/1w-RnsChsVtOMnlryi_hcmSSNGZt0vZUnhf5Z6Hkunag/edit",
    );
    expect(screen.getByRole("columnheader", { name: /Thứ 4 09\/12 · Hôm nay/ })).toHaveClass("today");
    expect(screen.getByRole("columnheader", { name: /Umaday \(Chủ nhật\) 13\/12/ })).toBeInTheDocument();
    expect(screen.getByText(/Cột Umaday là Chủ nhật/)).toBeInTheDocument();
    expect(screen.getAllByText("Không có ca").length).toBeGreaterThan(0);
    expect(screen.getByText(/Nhân vật Umaday của tuần này:/)).toBeInTheDocument();
    expect(screen.getByText("10h trưa").closest("tr")).toHaveClass("current");
  });

  it("shows missing state", async () => {
    const other = [["Worklog 30/11/2026 - 06/12/2026"], ...fixtureRows.slice(1)];
    render(<Schedule now={NOW} fetchFn={okFetch(toCsv(other)) as unknown as typeof fetch} />);
    expect(await screen.findByText("Chưa có lịch cho tuần đang xem.")).toBeInTheDocument();
    expect(screen.getByText(/không phải lỗi quyền chia sẻ/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Thử tải lại" })).toBeInTheDocument();
  });

  it("shows error state", async () => {
    render(<Schedule now={NOW} fetchFn={okFetch("<html></html>") as unknown as typeof fetch} />);
    expect(await screen.findByText("Không đọc được Google Sheet (kiểm tra quyền chia sẻ)")).toBeInTheDocument();
    expect(screen.getByText(/Chưa kết luận được tuần này có lịch hay không/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Thử tải lại" })).toBeInTheDocument();
  });

  it("labels empty past cells as already passed", async () => {
    const rows = fixtureRows.map((r) => [...r]);
    rows[3] = ["10h trưa", "", "", "Chrono", "Chrono"];
    render(<Schedule now={NOW} fetchFn={okFetch(toCsv(rows)) as unknown as typeof fetch} />);
    expect(await screen.findAllByText("Đã qua")).toHaveLength(2);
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

describe("Schedule sign-up", () => {
  const renderPage = async () => {
    render(<Schedule now={NOW} fetchFn={okFetch(toCsv(fixtureRows)) as unknown as typeof fetch} />);
    await screen.findByText("10h trưa");
  };

  it("offers sign-up only on empty cells of today or later", async () => {
    await renderPage();
    expect(screen.getByRole("button", { name: "Đăng ký 10h trưa – Thứ 6" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Đăng ký 10h trưa – Umaday" })).toBeInTheDocument();
    // "-" means no shift; filled cells are not offered.
    expect(screen.queryByRole("button", { name: "Đăng ký 17h (Riêng Umaday) – Thứ 6" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Đăng ký 7h sáng/ })).toBeNull();
  });

  it("registers a cell, writes the name and shows a notice", async () => {
    const user = userEvent.setup();
    localStorage.setItem("lyc.passcode", "pass");
    vi.mocked(api.registerShift).mockResolvedValue(undefined);
    await renderPage();
    await user.click(screen.getByRole("button", { name: "Đăng ký 10h trưa – Thứ 6" }));
    const dialog = await screen.findByRole("dialog", { name: "Đăng ký ca trực" });
    expect(within(dialog).getByLabelText("Ngày")).toHaveValue("4");
    await user.type(within(dialog).getByLabelText("Tên của bạn"), "Merlin");
    await user.click(within(dialog).getByRole("button", { name: "Đăng ký" }));
    expect(api.registerShift).toHaveBeenCalledWith({ tab: "07/12 - 13/12", day: 4, slot: "10h trưa", name: "Merlin" });
    expect(await screen.findByRole("status")).toHaveTextContent("Đã đăng ký 10h trưa – Thứ 6 cho Merlin");
    expect(screen.queryByRole("button", { name: "Đăng ký 10h trưa – Thứ 6" })).toBeNull();
  });

  it("shows the server error and keeps the dialog open", async () => {
    const user = userEvent.setup();
    localStorage.setItem("lyc.passcode", "pass");
    vi.mocked(api.registerShift).mockRejectedValue(new api.ApiError("taken", "Ô này đã có người đăng ký: Chrono"));
    await renderPage();
    await user.click(screen.getByRole("button", { name: "+ Đăng ký ca" }));
    const dialog = await screen.findByRole("dialog", { name: "Đăng ký ca trực" });
    await user.type(within(dialog).getByLabelText("Tên của bạn"), "Merlin");
    await user.click(within(dialog).getByRole("button", { name: "Đăng ký" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Ô này đã có người đăng ký: Chrono");
  });

  it("requires a name", async () => {
    const user = userEvent.setup();
    await renderPage();
    await user.click(screen.getByRole("button", { name: "Đăng ký 10h trưa – Thứ 6" }));
    const dialog = await screen.findByRole("dialog", { name: "Đăng ký ca trực" });
    await user.click(within(dialog).getByRole("button", { name: "Đăng ký" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent("Hãy nhập tên của bạn");
    expect(api.registerShift).not.toHaveBeenCalled();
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
    expect(screen.getByText(/Chưa kết luận được hôm nay có lịch hay không/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Thử tải lại" })).toBeInTheDocument();
  });
  it("explains an empty day and links to the schedule", async () => {
    const rows = fixtureRows.map((r) => [...r]);
    rows[2][3] = "";
    rows[3][3] = "";
    rows[4][3] = "-";
    rows[5][3] = "";
    render(<TodayOnDuty now={NOW} fetchFn={okFetch(toCsv(rows)) as unknown as typeof fetch} />);
    expect(await screen.findByText("Chưa có lịch hôm nay.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Xem lịch / đăng ký ca" })).toHaveAttribute("href", "#/schedule");
  });
  it("distinguishes a missing week from an empty day", async () => {
    const other = [["Worklog 30/11/2026 - 06/12/2026"], ...fixtureRows.slice(1)];
    render(<TodayOnDuty now={NOW} fetchFn={okFetch(toCsv(other)) as unknown as typeof fetch} />);
    expect(await screen.findByText("Chưa có lịch tuần này.")).toBeInTheDocument();
    expect(screen.queryByText("Chưa có lịch hôm nay.")).not.toBeInTheDocument();
  });
});
