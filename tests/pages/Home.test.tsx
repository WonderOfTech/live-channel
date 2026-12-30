import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Home from "../../src/pages/Home";
import * as officialNews from "../../src/lib/officialNews";
import type { OfficialNewsFile, OfficialNewsItem } from "../../src/lib/officialNews";

vi.mock("../../src/lib/officialNews", async () => {
  const actual = await vi.importActual<typeof import("../../src/lib/officialNews")>("../../src/lib/officialNews");
  return { ...actual, loadOfficialNews: vi.fn(), cachedOfficialNews: vi.fn(() => null) };
});
vi.mock("../../src/components/TodayOnDuty", () => ({ default: () => <section>TodayOnDuty mock</section> }));

const mk = (i: number, source: OfficialNewsItem["source"]): OfficialNewsItem => ({
  id: `${source}-${i}`, source, title: `tin ${source} ${i}`, category: "Game",
  publishedAt: new Date(2026, 0, i + 1).toISOString(),
  url: source === "uma_jp" ? `https://umamusume.jp/news/detail?id=${i}` : `https://umamusume.com/news/${i}/`,
});
const file = (items: OfficialNewsItem[]): OfficialNewsFile => ({
  fetchedAt: "2026-12-26T17:00:00.000Z", sources: {}, items,
});

describe("Home", () => {
  beforeEach(() => { vi.mocked(officialNews.loadOfficialNews).mockReset(); });

  it("shows greeting, TodayOnDuty and the 5 latest official news across both sources", async () => {
    const items = [7, 6, 5, 4, 3, 2].map((i) => mk(i, i % 2 ? "uma_en" : "uma_jp"));
    vi.mocked(officialNews.loadOfficialNews).mockResolvedValue(file(items));
    render(<MemoryRouter><Home /></MemoryRouter>);
    expect(screen.getByRole("heading", { level: 1, name: "Trang chủ" })).toBeInTheDocument();
    expect(screen.getByText("Chào mừng về Kênh Live của Loves Only You")).toBeInTheDocument();
    expect(screen.getByText("TodayOnDuty mock")).toBeInTheDocument();
    expect(await screen.findAllByRole("article")).toHaveLength(5);
    expect(screen.getByText("tin uma_en 7")).toBeInTheDocument();
    expect(screen.queryByText("tin uma_jp 2")).not.toBeInTheDocument();
  });

  it("shows the intro line and Vietnamese tile descriptions", async () => {
    vi.mocked(officialNews.loadOfficialNews).mockResolvedValue(file([]));
    render(<MemoryRouter><Home /></MemoryRouter>);
    expect(screen.getByText(/Trang nội bộ của team/)).toBeInTheDocument();
    for (const desc of [
      "Tin tức Uma Musume bản JP/EN", "Permission và minh chứng của họa sĩ",
      "Hồ sơ chi tiết nhân vật", "Danh sách lớp của nhân vật",
      "Lịch trực của team theo tuần", "Quay chọn ngẫu nhiên artist hoặc uma",
    ]) expect(screen.getByText(desc)).toBeInTheDocument();
    expect(await screen.findByText(/Chưa có tin chính thức nào/)).toBeInTheDocument();
  });

  it("shows a gentle message and retry when official news fails to load", async () => {
    vi.mocked(officialNews.loadOfficialNews)
      .mockRejectedValueOnce(new Error("hỏng"))
      .mockResolvedValueOnce(file([mk(1, "uma_jp")]));
    const user = userEvent.setup();
    render(<MemoryRouter><Home /></MemoryRouter>);
    expect(await screen.findByText(/Chưa tải được tin mới/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Mở trang News" })).toHaveAttribute("href", "/news");
    await user.click(screen.getByRole("button", { name: "Thử tải lại" }));
    expect(await screen.findByText("tin uma_jp 1")).toBeInTheDocument();
  });
});
