import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import News from "../../src/pages/News";
import AddPostDialog from "../../src/components/AddPostDialog";
import * as api from "../../src/lib/api";
import type { Post } from "../../src/lib/api";

vi.mock("../../src/lib/officialNews", async () => {
  const actual = await vi.importActual<typeof import("../../src/lib/officialNews")>("../../src/lib/officialNews");
  return { ...actual, loadOfficialNews: vi.fn(), cachedOfficialNews: vi.fn(() => null) };
});
import * as officialNews from "../../src/lib/officialNews";

vi.mock("../../src/lib/api", async () => {
  const actual = await vi.importActual<typeof import("../../src/lib/api")>("../../src/lib/api");
  return { ...actual, listPosts: vi.fn(), callFn: vi.fn(), previewPost: vi.fn(), addPost: vi.fn() };
});

const base: Post = {
  id: "1", source: "uma_jp", artistId: null, tweetId: "10", tweetUrl: "https://x.com/uma_musu/status/10",
  authorHandle: "uma_musu", textOriginal: "Hello JP", textVi: "Xin chào", translationStatus: "done",
  media: [], postedAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString(), addedBy: null,
  createdAt: new Date().toISOString(),
};

const officialFile = {
  fetchedAt: "2026-12-26T17:00:00.000Z",
  sources: { uma_jp: { fetchedAt: "2026-12-26T17:00:00.000Z", count: 1 } },
  items: [{
    id: "uma_jp-3644", source: "uma_jp" as const, title: "Tin chính thức JP", category: "Media",
    publishedAt: "2026-12-26T13:36:00.000Z", url: "https://umamusume.jp/news/detail?id=3644",
  }],
};

beforeEach(() => {
  vi.mocked(officialNews.loadOfficialNews).mockReset();
  vi.mocked(officialNews.loadOfficialNews).mockResolvedValue(officialFile);
  localStorage.clear();
  localStorage.setItem("lyc.passcode", "pw");
  vi.mocked(api.listPosts).mockReset();
  vi.mocked(api.callFn).mockReset();
  vi.mocked(api.previewPost).mockReset();
  vi.mocked(api.addPost).mockReset();
});

describe("News", () => {
  it("shows two tabs Uma Musume JP / Uma Musume EN", async () => {
    vi.mocked(api.listPosts).mockResolvedValue([]);
    render(<News />);
    expect(screen.getByRole("tab", { name: "Uma Musume JP" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Uma Musume EN" })).toBeInTheDocument();
    expect(await screen.findByText("Tin chính thức JP")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Đọc trên trang chính thức" })).toHaveAttribute("href", "https://umamusume.jp/news/detail?id=3644");
    expect(screen.getByText(/Cập nhật gần nhất/)).toBeInTheDocument();
  });

  it("explains the official empty state and links to official site and X", async () => {
    vi.mocked(officialNews.loadOfficialNews).mockResolvedValue({ fetchedAt: "2026-12-26T17:00:00.000Z", sources: {}, items: [] });
    vi.mocked(api.listPosts).mockResolvedValue([]);
    render(<News />);
    expect(await screen.findByText(/Chưa có tin chính thức nào/)).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Mở @uma_musu trên X" })[0]).toHaveAttribute("href", "https://x.com/uma_musu");
  });

  it("shows retry when official news fails to load", async () => {
    vi.mocked(officialNews.loadOfficialNews).mockRejectedValue(new Error("hỏng file"));
    vi.mocked(api.listPosts).mockResolvedValue([]);
    render(<News />);
    expect(await screen.findByText(/Không tải được tin chính thức: hỏng file/)).toBeInTheDocument();
  });

  it("shows a retry button when saved posts fail to load", async () => {
    const user = userEvent.setup();
    vi.mocked(api.listPosts)
      .mockRejectedValueOnce(new Error("mạng lỗi"))
      .mockResolvedValueOnce([]);
    render(<News />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Không tải được bài đã lưu: mạng lỗi");
    await user.click(screen.getByRole("button", { name: "Thử tải lại" }));
    expect(await screen.findByText(/Chưa có bài nào được lưu/)).toBeInTheDocument();
    expect(api.listPosts).toHaveBeenCalledTimes(2);
  });

  it("renders posts with original and Vietnamese text", async () => {
    vi.mocked(api.listPosts).mockResolvedValue([base]);
    render(<News />);
    expect(await screen.findByText("Xin chào")).toBeInTheDocument();
    expect(screen.getByText("Hello JP")).toBeInTheDocument();
    expect(screen.getByText("3 giờ trước")).toBeInTheDocument();
  });

  it("post with translationStatus failed shows Dịch lại button", async () => {
    vi.mocked(api.listPosts).mockResolvedValue([{ ...base, textVi: null, translationStatus: "failed" }]);
    render(<News />);
    expect(await screen.findByRole("button", { name: "Dịch lại" })).toBeInTheDocument();
  });

  it("shows who added the post", async () => {
    vi.mocked(api.listPosts).mockResolvedValue([{ ...base, addedBy: "Lan" }]);
    render(<News />);
    expect(await screen.findByText("Thêm bởi Lan")).toBeInTheDocument();
  });

  it("reloads the list even when retranslate fails", async () => {
    vi.mocked(api.listPosts).mockResolvedValue([base]);
    vi.mocked(api.callFn).mockRejectedValue(new api.ApiError("translate_quota", "Hết quota"));
    const user = userEvent.setup();
    render(<News />);
    await user.click(await screen.findByRole("button", { name: "Dịch lại" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Hết quota");
    await waitFor(() => expect(api.listPosts).toHaveBeenCalledTimes(2));
  });

  it("empty text post shows (Không có chữ)", async () => {
    vi.mocked(api.listPosts).mockResolvedValue([{ ...base, textOriginal: "", textVi: null }]);
    render(<News />);
    expect(await screen.findByText("(Không có chữ)")).toBeInTheDocument();
  });
});

describe("AddPostDialog", () => {
  const preview = {
    id: "1", handle: "uma_musu", authorName: "Uma Official", text: "Tweet body", postedAt: "2026-01-01T00:00:00Z",
    media: [{ type: "photo" as const, url: "https://pbs.twimg.com/a.jpg", thumb: "https://pbs.twimg.com/a_s.jpg" }],
    url: "https://x.com/uma_musu/status/1",
  };
  const open = async (onAdded = vi.fn()) => {
    const user = userEvent.setup();
    render(<AddPostDialog source="uma_jp" onAdded={onAdded} />);
    await user.click(screen.getByRole("button", { name: "Thêm bài" }));
    await user.type(screen.getByLabelText("Link bài đăng X"), "https://x.com/foo/status/1");
    return user;
  };

  it("previews first, then saves without the preview flag", async () => {
    vi.mocked(api.previewPost).mockResolvedValue({ preview });
    vi.mocked(api.addPost).mockResolvedValue({ ...base, createdAt: new Date().toISOString() });
    const onAdded = vi.fn();
    const user = await open(onAdded);
    await user.click(screen.getByRole("button", { name: "Xem trước" }));
    expect(await screen.findByText("Tweet body")).toBeInTheDocument();
    expect(screen.getByText("Uma Official", { exact: false })).toBeInTheDocument();
    expect(screen.getByAltText("Ảnh trong bài")).toHaveAttribute("src", "https://pbs.twimg.com/a_s.jpg");
    expect(api.addPost).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    await waitFor(() => expect(onAdded).toHaveBeenCalled());
    expect(api.addPost).toHaveBeenCalledTimes(1);
    expect(vi.mocked(api.addPost).mock.calls[0][0]).not.toHaveProperty("preview");
  });

  it("shows server message for wrong_source on preview", async () => {
    vi.mocked(api.previewPost).mockRejectedValue(new api.ApiError("wrong_source", "Link này không phải của @uma_musu"));
    const user = await open();
    await user.click(screen.getByRole("button", { name: "Xem trước" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Link này không phải của @uma_musu");
    expect(api.addPost).not.toHaveBeenCalled();
  });

  it("when FxTwitter fails dialog offers manual entry, saved without preview", async () => {
    vi.mocked(api.previewPost).mockRejectedValue(new api.ApiError("fetch_failed", "Không lấy được bài đăng từ X."));
    vi.mocked(api.addPost).mockResolvedValue({ ...base, createdAt: new Date().toISOString() });
    const user = await open();
    await user.click(screen.getByRole("button", { name: "Xem trước" }));
    const ta = await screen.findByLabelText("Nội dung bài (nhập tay)");
    await user.click(ta);
    await user.type(ta, "xin chào");
    expect(ta).toHaveValue("xin chào");
    expect(ta).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Lưu bài" }));
    await waitFor(() => expect(api.addPost).toHaveBeenCalled());
    expect(vi.mocked(api.addPost).mock.calls[0][0].manual?.text).toBe("xin chào");
  });

  it("duplicate returned from preview is reported, not previewed", async () => {
    vi.mocked(api.previewPost).mockResolvedValue({ post: { ...base, createdAt: "2020-01-01T00:00:00Z" } });
    const onAdded = vi.fn();
    const user = await open(onAdded);
    await user.click(screen.getByRole("button", { name: "Xem trước" }));
    expect(await screen.findByText("Bài này đã có rồi")).toBeInTheDocument();
    expect(onAdded).toHaveBeenCalled();
  });
});
