import { render, screen } from "@testing-library/react";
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

  it("shows a gentle message when Supabase is not configured", async () => {
    vi.mocked(api.listPosts).mockRejectedValue(new api.ApiError("not_configured", api.NOT_CONFIGURED));
    render(<MemoryRouter><Home /></MemoryRouter>);
    expect(await screen.findByText(/Chưa tải được tin mới/)).toBeInTheDocument();
  });
});
