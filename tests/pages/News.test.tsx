import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import News from "../../src/pages/News";
import AddPostDialog from "../../src/components/AddPostDialog";
import * as api from "../../src/lib/api";
import type { Post } from "../../src/lib/api";

vi.mock("../../src/lib/api", async () => {
  const actual = await vi.importActual<typeof import("../../src/lib/api")>("../../src/lib/api");
  return { ...actual, listPosts: vi.fn(), callFn: vi.fn() };
});

const base: Post = {
  id: "1", source: "uma_jp", artistId: null, tweetId: "10", tweetUrl: "https://x.com/uma_musu/status/10",
  authorHandle: "uma_musu", textOriginal: "Hello JP", textVi: "Xin chào", translationStatus: "done",
  media: [], postedAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString(), addedBy: null,
  createdAt: new Date().toISOString(),
};

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("lyc.passcode", "pw");
  vi.mocked(api.listPosts).mockReset();
  vi.mocked(api.callFn).mockReset();
});

describe("News", () => {
  it("shows two tabs Uma Musume JP / Uma Musume EN", async () => {
    vi.mocked(api.listPosts).mockResolvedValue([]);
    render(<News />);
    expect(screen.getByRole("tab", { name: "Uma Musume JP" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Uma Musume EN" })).toBeInTheDocument();
    await screen.findByText(/Chưa có bài/);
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

  it("empty text post shows (Không có chữ)", async () => {
    vi.mocked(api.listPosts).mockResolvedValue([{ ...base, textOriginal: "", textVi: null }]);
    render(<News />);
    expect(await screen.findByText("(Không có chữ)")).toBeInTheDocument();
  });
});

describe("AddPostDialog", () => {
  const open = async () => {
    const user = userEvent.setup();
    render(<AddPostDialog source="uma_jp" onAdded={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Thêm bài" }));
    await user.type(screen.getByLabelText("Link bài đăng X"), "https://x.com/foo/status/1");
    return user;
  };

  it("AddPostDialog shows server message for wrong_source", async () => {
    vi.mocked(api.callFn).mockRejectedValue(new api.ApiError("wrong_source", "Link này không phải của @uma_musu"));
    const user = await open();
    await user.click(screen.getByRole("button", { name: "Lưu bài" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Link này không phải của @uma_musu");
  });

  it("when FxTwitter fails (error tweet_unavailable) dialog offers manual text entry", async () => {
    vi.mocked(api.callFn).mockRejectedValue(new api.ApiError("tweet_unavailable", "Không lấy được bài đăng từ X."));
    const user = await open();
    await user.click(screen.getByRole("button", { name: "Lưu bài" }));
    expect(await screen.findByLabelText("Nội dung bài (nhập tay)")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Không lấy được"));
  });

  it("typing in manual textarea keeps focus and full value", async () => {
    vi.mocked(api.callFn).mockRejectedValue(new api.ApiError("fetch_failed", "Không lấy được bài đăng từ X."));
    const user = await open();
    await user.click(screen.getByRole("button", { name: "Lưu bài" }));
    const ta = await screen.findByLabelText("Nội dung bài (nhập tay)");
    await user.click(ta);
    await user.type(ta, "xin chào");
    expect(ta).toHaveValue("xin chào");
    expect(ta).toHaveFocus();
  });
});
