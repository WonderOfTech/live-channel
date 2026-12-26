import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Wheelspin from "../../src/pages/Wheelspin";
import * as api from "../../src/lib/api";
import * as chars from "../../src/lib/characters";

vi.mock("../../src/lib/api", async () => ({
  ...(await vi.importActual<typeof import("../../src/lib/api")>("../../src/lib/api")), listArtists: vi.fn(),
}));
vi.mock("../../src/lib/characters", async () => ({
  ...(await vi.importActual<typeof import("../../src/lib/characters")>("../../src/lib/characters")), loadCharacters: vi.fn(),
}));

const list = () => screen.getByRole("region", { name: /^Danh sách/ });
const history = () => screen.getByRole("region", { name: "Lịch sử quay" });

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce"), addEventListener() {}, removeEventListener() {} }));
  vi.mocked(api.listArtists).mockResolvedValue([
    { id: "1", handle: "nd", displayName: "ND", avatarUrl: null, xUrl: null, addedBy: null, proofCount: 0, lastProofAt: null },
  ]);
  vi.mocked(chars.loadCharacters).mockResolvedValue([
    { slug: "special-week", nameEn: "Special Week", image: "a.png", sources: [] },
    { slug: "oguri-cap", nameEn: "Oguri Cap", image: "b.png", sources: [] },
  ]);
});
afterEach(() => vi.unstubAllGlobals());

describe("Wheelspin", () => {
  it("lists artists first, then uma after switching", async () => {
    render(<Wheelspin />);
    expect(await within(list()).findByText("ND")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Quay uma" }));
    expect(await within(list()).findByText("Special Week")).toBeInTheDocument();
    expect(within(list()).queryByText("ND")).not.toBeInTheDocument();
  });

  it("keep mode records the spin and leaves the name; history survives a remount", async () => {
    const { unmount } = render(<Wheelspin />);
    await within(list()).findByText("ND");
    await userEvent.click(screen.getByRole("button", { name: "Quay" }));
    expect(screen.getByRole("status")).toHaveTextContent("ND");
    expect(within(history()).getByText("ND")).toBeInTheDocument();
    expect(within(list()).getByText("ND")).toBeInTheDocument();
    unmount();
    render(<Wheelspin />);
    expect(within(history()).getByText("ND")).toBeInTheDocument();
  });

  it("remove mode takes the winner off and can restore it", async () => {
    render(<Wheelspin />);
    await within(list()).findByText("ND");
    await userEvent.click(screen.getByRole("button", { name: "Bỏ tên vừa trúng" }));
    await userEvent.click(screen.getByRole("button", { name: "Quay" }));
    expect(within(list()).queryByText("ND")).not.toBeInTheDocument();
    const restore = screen.getByRole("button", { name: "Khôi phục 1 tên đã bỏ" });
    await waitFor(() => expect(restore).toBeEnabled(), { timeout: 3000 });
    expect(screen.getByRole("button", { name: "Quay" })).toBeDisabled();
    await userEvent.click(restore);
    expect(within(list()).getByText("ND")).toBeInTheDocument();
  });

  it("adds, rejects a duplicate and removes names", async () => {
    render(<Wheelspin />);
    await within(list()).findByText("ND");
    const input = screen.getByLabelText("Tên muốn thêm");
    await userEvent.type(input, "Bạn mới{Enter}");
    expect(within(list()).getByText("Bạn mới")).toBeInTheDocument();
    await userEvent.type(input, "nd{Enter}");
    expect(screen.getByRole("alert")).toHaveTextContent("đã có");
    await userEvent.click(screen.getByRole("button", { name: "Bỏ Bạn mới" }));
    expect(within(list()).queryByText("Bạn mới")).not.toBeInTheDocument();
  });

  it("searches the participant list without removing anyone from the wheel", async () => {
    render(<Wheelspin />);
    await within(list()).findByText("ND");
    await userEvent.click(screen.getByRole("button", { name: "Quay uma" }));
    await within(list()).findByText("Special Week");
    expect(screen.getByText("2 người tham gia vòng quay")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Tìm người tham gia/), "oguri");
    expect(within(list()).getByText("Oguri Cap")).toBeInTheDocument();
    expect(within(list()).queryByText("Special Week")).not.toBeInTheDocument();
    expect(screen.getByText(/Đang hiện 1\/2 người tham gia/)).toBeInTheDocument();
    expect(screen.getByText("2 người tham gia vòng quay")).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText(/Tìm người tham gia/));
    await userEvent.type(screen.getByLabelText(/Tìm người tham gia/), "zzzz");
    expect(screen.getByText(/Không có người tham gia nào khớp/)).toBeInTheDocument();
  });

  it("states that history is stored only on this device", async () => {
    render(<Wheelspin />);
    await within(list()).findByText("ND");
    expect(within(history()).getByText(/chỉ lưu trên thiết bị\/trình duyệt này/)).toBeInTheDocument();
    expect(within(history()).getByText(/không dùng chung với thành viên khác/)).toBeInTheDocument();
  });

  it("still works with own names when artists cannot be loaded", async () => {
    vi.mocked(api.listArtists).mockRejectedValue(new Error("Không tải được"));
    render(<Wheelspin />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Không tải được");
    await userEvent.type(screen.getByLabelText("Tên muốn thêm"), "A{Enter}");
    expect(screen.getByRole("button", { name: "Quay" })).toBeEnabled();
  });
});
