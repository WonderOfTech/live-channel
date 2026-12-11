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
    upsertArtist: vi.fn(), callFn: vi.fn(),
  };
});
vi.mock("../../src/components/XTimeline", () => ({ default: () => <div data-testid="timeline" /> }));

const artist = (o: Partial<Artist>): Artist => ({
  id: "a1", handle: "nd_dokutokage", displayName: "ND Dokutokage", avatarUrl: null,
  xUrl: "https://x.com/nd_dokutokage", proofCount: 3, lastProofAt: "2026-12-01T00:00:00Z", ...o,
});

beforeEach(() => {
  localStorage.clear();
  for (const k of ["listArtists", "getArtist", "listPosts", "listProofs", "uploadProof", "upsertArtist"] as const) {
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
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(api.upsertArtist).toHaveBeenCalledWith("https://x.com/nd_dokutokage", "ND");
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
});
