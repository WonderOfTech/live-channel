import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Permissions from "../../src/pages/Permissions";
import ArtistPage from "../../src/pages/ArtistPage";
import AddPermissionDialog from "../../src/pages/AddPermissionDialog";
import * as api from "../../src/lib/api";
import type { Artist } from "../../src/lib/api";

vi.mock("../../src/lib/api", async () => {
  const actual = await vi.importActual<typeof import("../../src/lib/api")>("../../src/lib/api");
  return {
    ...actual,
    listArtists: vi.fn(), getArtist: vi.fn(), listPosts: vi.fn(), listProofs: vi.fn(), uploadProof: vi.fn(),
    upsertArtist: vi.fn(), editArtist: vi.fn(), editProof: vi.fn(), callFn: vi.fn(),
  };
});
vi.mock("../../src/components/XTimeline", () => ({ default: () => <div data-testid="timeline" /> }));

const artist = (o: Partial<Artist>): Artist => ({
  id: "a1", handle: "nd_dokutokage", displayName: "ND Dokutokage", avatarUrl: null,
  xUrl: "https://x.com/nd_dokutokage", addedBy: null, proofCount: 3, lastProofAt: "2026-12-01T00:00:00Z", ...o,
});

beforeEach(() => {
  localStorage.clear();
  for (const k of ["listArtists", "getArtist", "listPosts", "listProofs", "uploadProof", "upsertArtist", "editArtist", "editProof"] as const) {
    (vi.mocked(api[k]) as any).mockReset();
  }
});

describe("Permissions", () => {
  it("lists artists with proof count", async () => {
    vi.mocked(api.listArtists).mockResolvedValue([artist({}), artist({ id: "a2", handle: "other", displayName: "Other", proofCount: 1 })]);
    render(<MemoryRouter><Permissions /></MemoryRouter>);
    expect(await screen.findByText("ND Dokutokage")).toBeInTheDocument();
    expect(screen.getByText("@nd_dokutokage")).toBeInTheDocument();
    expect(screen.getByText("3 minh chứng")).toBeInTheDocument();
    expect(screen.getByText("1 minh chứng")).toBeInTheDocument();
  });

  it("shows count, legend and proof status pills", async () => {
    vi.mocked(api.listArtists).mockResolvedValue([
      artist({}), artist({ id: "a2", handle: "other", displayName: "Other", proofCount: 0, lastProofAt: null }),
    ]);
    render(<MemoryRouter><Permissions /></MemoryRouter>);
    expect(await screen.findByText("Đang hiện 2/2 họa sĩ")).toBeInTheDocument();
    expect(screen.getByLabelText("Chú giải trạng thái")).toBeInTheDocument();
    // one pill in the legend + one on the card, for each status
    expect(screen.getAllByText("Đã có minh chứng")).toHaveLength(2);
    expect(screen.getAllByText("Chưa có minh chứng")).toHaveLength(2);
    await userEvent.type(screen.getByRole("searchbox"), "other");
    expect(screen.getByText("Đang hiện 1/2 họa sĩ")).toBeInTheDocument();
  });

  it("shows who posted the permission, only when known", async () => {
    vi.mocked(api.listArtists).mockResolvedValue([artist({ addedBy: "Live" }), artist({ id: "a2", handle: "other", displayName: "Other" })]);
    render(<MemoryRouter><Permissions /></MemoryRouter>);
    expect(await screen.findByText("Đăng bởi Live")).toBeInTheDocument();
    expect(screen.getAllByText(/Đăng bởi/)).toHaveLength(1);
  });

  it("search filters by handle and name", async () => {
    const user = userEvent.setup();
    vi.mocked(api.listArtists).mockResolvedValue([artist({}), artist({ id: "a2", handle: "other", displayName: "Zed Name" })]);
    render(<MemoryRouter><Permissions /></MemoryRouter>);
    await screen.findByText("ND Dokutokage");
    await user.type(screen.getByRole("searchbox"), "zed");
    expect(screen.queryByText("ND Dokutokage")).not.toBeInTheDocument();
    expect(screen.getByText("Zed Name")).toBeInTheDocument();
    await user.clear(screen.getByRole("searchbox"));
    await user.type(screen.getByRole("searchbox"), "dokutokage");
    expect(screen.getByText("ND Dokutokage")).toBeInTheDocument();
    expect(screen.queryByText("Zed Name")).not.toBeInTheDocument();
  });
});

describe("AddPermissionDialog", () => {
  it("rejects profile link that is a status link", async () => {
    const user = userEvent.setup();
    render(<AddPermissionDialog onDone={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: /Thêm permission/ }));
    await user.type(screen.getByLabelText(/Link X của artist/), "https://x.com/foo/status/123");
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/link trang cá nhân/i);
    expect(api.uploadProof).not.toHaveBeenCalled();
  });

  it("saves the artist without images (images are optional)", async () => {
    const user = userEvent.setup();
    localStorage.setItem("lyc.passcode", "pw");
    vi.mocked(api.upsertArtist).mockResolvedValue(artist({ proofCount: 0 }));
    const onDone = vi.fn();
    render(<AddPermissionDialog onDone={onDone} />);
    await user.click(screen.getByRole("button", { name: /Thêm permission/ }));
    await user.type(screen.getByLabelText(/Link X của artist/), "https://x.com/nd_dokutokage");
    await user.type(screen.getByLabelText(/Tên hiển thị/), "ND");
    await user.type(screen.getByLabelText(/Tên người đăng/), "Live");
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(api.upsertArtist).toHaveBeenCalledWith("https://x.com/nd_dokutokage", "ND", "Live");
    expect(api.uploadProof).not.toHaveBeenCalled();
  });

  it("refuses a note without images instead of dropping it", async () => {
    const user = userEvent.setup();
    localStorage.setItem("lyc.passcode", "pw");
    render(<AddPermissionDialog onDone={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: /Thêm permission/ }));
    await user.type(screen.getByLabelText(/Link X của artist/), "https://x.com/nd_dokutokage");
    await user.type(screen.getByLabelText(/Ghi chú/), "Được dịch");
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/Ghi chú được lưu kèm ảnh/);
    expect(api.upsertArtist).not.toHaveBeenCalled();
    expect(api.uploadProof).not.toHaveBeenCalled();
  });
});

describe("ArtistPage", () => {
  const renderPage = () =>
    render(
      <MemoryRouter initialEntries={["/permissions/nd_dokutokage"]}>
        <Routes><Route path="/permissions/:handle" element={<ArtistPage />} /></Routes>
      </MemoryRouter>,
    );

  beforeEach(() => {
    vi.mocked(api.getArtist).mockResolvedValue(artist({}));
    vi.mocked(api.listPosts).mockResolvedValue([]);
  });

  it('without passcode shows "Nhập mã team để xem" instead of images', async () => {
    renderPage();
    expect(await screen.findByText("Nhập mã team để xem")).toBeInTheDocument();
    expect(api.listProofs).not.toHaveBeenCalled();
    expect(screen.queryByRole("img", { name: /minh chứng/i })).not.toBeInTheDocument();
  });

  it("with passcode calls list-proofs and renders images", async () => {
    localStorage.setItem("lyc.passcode", "pw");
    vi.mocked(api.listProofs).mockResolvedValue([
      { id: "p1", note: "Được dịch", uploadedBy: "Live", createdAt: "2026-12-01T00:00:00Z", url: "https://signed/1.webp" },
    ]);
    renderPage();
    const img = await screen.findByRole("img", { name: /minh chứng/i });
    expect(img).toHaveAttribute("src", "https://signed/1.webp");
    expect(api.listProofs).toHaveBeenCalledWith("nd_dokutokage");
    await waitFor(() => expect(screen.queryByText("Nhập mã team để xem")).not.toBeInTheDocument());
  });

  it("shows the poster and edits the artist", async () => {
    const user = userEvent.setup();
    localStorage.setItem("lyc.passcode", "pw");
    vi.mocked(api.listProofs).mockResolvedValue([]);
    vi.mocked(api.getArtist).mockResolvedValue(artist({ addedBy: "Live" }));
    vi.mocked(api.editArtist).mockResolvedValue(undefined);
    renderPage();
    expect(await screen.findByText("Đăng bởi Live")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Sửa" }));
    const name = screen.getByLabelText("Tên hiển thị");
    expect(name).toHaveValue("ND Dokutokage");
    await user.clear(name);
    await user.type(name, "ND mới");
    const by = screen.getByLabelText("Tên người đăng");
    await user.clear(by);
    await user.type(by, "Buu");
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    expect(await screen.findByRole("heading", { name: "ND mới" })).toBeInTheDocument();
    expect(screen.getByText("Đăng bởi Buu")).toBeInTheDocument();
    expect(api.editArtist).toHaveBeenCalledWith("a1", "ND mới", "Buu");
  });

  it("shows the proof uploader in the grid and edits the proof", async () => {
    const user = userEvent.setup();
    localStorage.setItem("lyc.passcode", "pw");
    const proof = { id: "p1", note: "Cũ", uploadedBy: "Live", createdAt: "2026-12-01T00:00:00Z", url: "https://signed/1.webp" };
    vi.mocked(api.listProofs).mockResolvedValueOnce([proof]).mockResolvedValue([{ ...proof, note: "Mới", uploadedBy: "Buu" }]);
    vi.mocked(api.editProof).mockResolvedValue(undefined);
    renderPage();
    expect(await screen.findByText("Đăng bởi Live")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Phóng to ảnh minh chứng" }));
    await user.click(screen.getByRole("button", { name: "Sửa minh chứng" }));
    const note = screen.getByLabelText(/Ghi chú/);
    await user.clear(note);
    await user.type(note, "Mới");
    const by = screen.getByLabelText("Tên người đăng");
    await user.clear(by);
    await user.type(by, "Buu");
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    expect(await screen.findByText("Đăng bởi Buu")).toBeInTheDocument();
    expect(api.editProof).toHaveBeenCalledWith("p1", "Mới", "Buu");
  });

  it("keeps the edit dialog open and shows the error when saving fails", async () => {
    const user = userEvent.setup();
    localStorage.setItem("lyc.passcode", "pw");
    vi.mocked(api.listProofs).mockResolvedValue([]);
    vi.mocked(api.editArtist).mockRejectedValue(new Error("Sai mã team"));
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Sửa" }));
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Sai mã team");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
