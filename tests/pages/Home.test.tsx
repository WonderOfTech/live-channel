import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Home from "../../src/pages/Home";
import * as api from "../../src/lib/api";
import type { Post } from "../../src/lib/api";

vi.mock("../../src/lib/api", async () => {
  const actual = await vi.importActual<typeof import("../../src/lib/api")>("../../src/lib/api");
  return { ...actual, listPosts: vi.fn(), callFn: vi.fn() };
});
vi.mock("../../src/components/TodayOnDuty", () => ({ default: () => <section>TodayOnDuty mock</section> }));

const mk = (i: number, source: Post["source"]): Post => ({
  id: `${source}${i}`, source, artistId: null, tweetId: `${i}`, tweetUrl: null, authorHandle: "h",
  textOriginal: `orig ${source} ${i}`, textVi: `bài ${source} ${i}`, translationStatus: "done", media: [],
  postedAt: new Date(2026, 0, i + 1).toISOString(), addedBy: null, createdAt: new Date(2026, 0, i + 1).toISOString(),
});

describe("Home", () => {
  beforeEach(() => { vi.mocked(api.listPosts).mockReset(); });

  it("shows greeting, TodayOnDuty and the 5 latest posts across both sources", async () => {
    vi.mocked(api.listPosts).mockImplementation(async (s) => [0, 1, 2, 3].map((i) => mk(i * 2 + (s === "uma_en" ? 1 : 0), s)));
    render(<MemoryRouter><Home /></MemoryRouter>);
    expect(screen.getByRole("heading", { level: 1, name: "Trang chủ" })).toBeInTheDocument();
    expect(screen.getByText("Chào mừng về Kênh Live của Loves Only You")).toBeInTheDocument();
    expect(screen.getByText("TodayOnDuty mock")).toBeInTheDocument();
    expect(await screen.findAllByRole("article")).toHaveLength(5);
    expect(screen.getByText("bài uma_en 7")).toBeInTheDocument();
    expect(screen.getByText("bài uma_jp 6")).toBeInTheDocument();
    expect(screen.queryByText("bài uma_jp 2")).not.toBeInTheDocument();
  });

  it("shows the intro line and Vietnamese tile descriptions", async () => {
    vi.mocked(api.listPosts).mockResolvedValue([]);
    render(<MemoryRouter><Home /></MemoryRouter>);
    expect(screen.getByText(/Trang nội bộ của team/)).toBeInTheDocument();
    for (const desc of [
      "Tin tức Uma Musume bản JP/EN", "Permission và minh chứng của họa sĩ",
      "Hồ sơ chi tiết nhân vật", "Danh sách lớp của nhân vật",
      "Lịch trực của team theo tuần", "Quay chọn ngẫu nhiên artist hoặc uma",
    ]) expect(screen.getByText(desc)).toBeInTheDocument();
  });

  it("shows a gentle message when Supabase is not configured", async () => {
    vi.mocked(api.listPosts).mockRejectedValue(new api.ApiError("not_configured", api.NOT_CONFIGURED));
    render(<MemoryRouter><Home /></MemoryRouter>);
    expect(await screen.findByText(/Chưa tải được tin mới/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Thử tải lại" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Mở trang News" })).toHaveAttribute("href", "/news");
  });

  it("reloads posts after deleting a card", async () => {
    localStorage.setItem("lyc.passcode", "pw");
    vi.spyOn(window, "confirm").mockReturnValue(true);
    vi.mocked(api.callFn).mockResolvedValue({});
    vi.mocked(api.listPosts)
      .mockResolvedValueOnce([mk(1, "uma_jp")]).mockResolvedValueOnce([])
      .mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    const user = userEvent.setup();
    render(<MemoryRouter><Home /></MemoryRouter>);
    await user.click(await screen.findByRole("button", { name: "Xóa" }));
    await waitFor(() => expect(screen.queryByRole("article")).not.toBeInTheDocument());
    expect(screen.getByText("Chưa có bài nào được lưu.")).toBeInTheDocument();
    expect(screen.getByText(/Đây là trạng thái trống, không phải lỗi tải/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Mở trang News" })).toBeInTheDocument();
  });
  it("warns when only one news source fails instead of presenting the list as complete", async () => {
    vi.mocked(api.listPosts).mockImplementation(async (s) => {
      if (s === "uma_en") throw new Error("EN down");
      return [mk(1, "uma_jp")];
    });
    render(<MemoryRouter><Home /></MemoryRouter>);
    expect(await screen.findByText(/Một nguồn tin chưa tải được/)).toBeInTheDocument();
    expect(screen.getByText("bài uma_jp 1")).toBeInTheDocument();
    expect(screen.queryByText(/Đây là trạng thái trống/)).not.toBeInTheDocument();
  });

});
