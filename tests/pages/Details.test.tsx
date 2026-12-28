import { render, screen, fireEvent, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Details from "../../src/pages/Details";
import CharacterPage from "../../src/pages/CharacterPage";
import ClassPage from "../../src/pages/ClassPage";
import * as chars from "../../src/lib/characters";
import type { Character } from "../../src/lib/characters";

vi.mock("../../src/lib/characters", async () => {
  const actual = await vi.importActual<typeof import("../../src/lib/characters")>("../../src/lib/characters");
  return { ...actual, loadCharacters: vi.fn(), loadClasses: vi.fn() };
});

const list: Character[] = [
  { slug: "special-week", nameEn: "Special Week", nameJp: "スペシャルウィーク", image: "data/img/special-week.webp", dorm: "Miho", year: "高等部1年", schoolClass: "A組", birthday: "May 2", height: "158cm", voiceActor: "Azumi Waki",
    profile: "A cheerful Umamusume.",
    sources: [{ name: "wiki", url: "https://umamusu.wiki/Special_Week" }, { name: "official", url: "https://umamusume.com/characters" }] },
  { slug: "oguri-cap", nameEn: "Oguri Cap", image: "https://x.test/o.png", dorm: "Ritto", sources: [] },
  { slug: "loner", nameEn: "Loner Uma", image: "x.png", dorm: "一人暮らし", sources: [] },
];

beforeEach(() => {
  vi.mocked(chars.loadCharacters).mockResolvedValue(list);
  vi.mocked(chars.loadClasses).mockResolvedValue([
    { year: "高等部3年", className: "B組", members: ["oguri-cap"] },
    { year: "高等部1年", className: "A組", members: ["special-week"] },
  ]);
});

describe("Details", () => {
  it("search 'special' shows Special Week only", async () => {
    render(<MemoryRouter><Details /></MemoryRouter>);
    expect(await screen.findByText("Oguri Cap")).toBeInTheDocument();
    await userEvent.type(screen.getByRole("searchbox"), "special");
    expect(screen.getByText("Special Week")).toBeInTheDocument();
    expect(screen.queryByText("Oguri Cap")).not.toBeInTheDocument();
  });

  it("filters by dorm (options derived from data)", async () => {
    render(<MemoryRouter><Details /></MemoryRouter>);
    await screen.findByText("Oguri Cap");
    const group = screen.getByRole("radiogroup", { name: "Ký túc xá" });
    expect(within(group).getByRole("radio", { name: "Tất cả" })).toHaveAttribute("aria-checked", "true");
    await userEvent.click(within(group).getByRole("radio", { name: "Ritto" }));
    expect(within(group).getByRole("radio", { name: "Ritto" })).toHaveAttribute("aria-checked", "true");
    expect(screen.queryByText("Special Week")).not.toBeInTheDocument();
    expect(screen.getByText("Oguri Cap")).toBeInTheDocument();
  });

  it("shows Japanese dorm names as romaji with a Vietnamese note", async () => {
    render(<MemoryRouter><Details /></MemoryRouter>);
    await screen.findByText("Oguri Cap");
    const chip = screen.getByRole("radio", { name: "Hitorigurashi (Sống một mình)" });
    expect(chip).toHaveAttribute("title", "一人暮らし");
    await userEvent.click(chip);
    expect(screen.getByText("Loner Uma")).toBeInTheDocument();
    expect(screen.queryByText("Oguri Cap")).not.toBeInTheDocument();
  });

  it("shows result count and data sources without inventing a sync date", async () => {
    render(<MemoryRouter><Details /></MemoryRouter>);
    expect(await screen.findByText("Đang hiện 3/3 nhân vật")).toBeInTheDocument();
    expect(screen.getByText(/Dữ liệu nhân vật đồng bộ từ: Umamusu Wiki, Trang chính thức/)).toBeInTheDocument();
    expect(screen.getByText(/không ghi ngày đồng bộ/)).toBeInTheDocument();
    await userEvent.type(screen.getByRole("searchbox"), "oguri");
    expect(screen.getByText("Đang hiện 1/3 nhân vật")).toBeInTheDocument();
  });

  it("empty filter state offers clearing the filter", async () => {
    render(<MemoryRouter><Details /></MemoryRouter>);
    await screen.findByText("Oguri Cap");
    await userEvent.type(screen.getByRole("searchbox"), "zzzz");
    expect(screen.getByText(/Không tìm thấy nhân vật nào khớp/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Xóa bộ lọc" }));
    expect(screen.getByText("Oguri Cap")).toBeInTheDocument();
  });

  it("prefixes relative image paths with BASE_URL", async () => {
    render(<MemoryRouter><Details /></MemoryRouter>);
    const img = await screen.findByAltText("Special Week");
    expect(img.getAttribute("src")).toBe(import.meta.env.BASE_URL + "data/img/special-week.webp");
  });
});

describe("CharacterPage", () => {
  const renderPage = () => render(
    <MemoryRouter initialEntries={["/details/special-week"]}>
      <Routes><Route path="/details/:slug" element={<CharacterPage />} /></Routes>
    </MemoryRouter>);

  it("shows source links", async () => {
    renderPage();
    const link = await screen.findByRole("link", { name: /Umamusu Wiki/ });
    expect(link).toHaveAttribute("href", "https://umamusu.wiki/Special_Week");
    expect(screen.getByRole("link", { name: /Trang chính thức/ })).toBeInTheDocument();
  });

  it("shows Vietnamese birthday/height labels and the untranslated-profile note", async () => {
    renderPage();
    expect(await screen.findByText("2 tháng 5")).toBeInTheDocument();
    expect(screen.getByText("158 cm")).toBeInTheDocument();
    expect(screen.getByText("Diễn viên lồng tiếng (seiyuu)")).toBeInTheDocument();
    expect(screen.getByText(/giữ nguyên văn tiếng Anh từ trang chính thức, chưa dịch/)).toBeInTheDocument();
    expect(screen.getByText("A cheerful Umamusume.")).toBeInTheDocument();
  });

  it("missing image falls back to placeholder", async () => {
    renderPage();
    const img = await screen.findByAltText("Special Week");
    fireEvent.error(img);
    expect(await screen.findByRole("img", { name: /chưa có ảnh/ })).toBeInTheDocument();
  });
});

describe("ClassPage", () => {
  it("groups by year then class; member click navigates to /details/<slug>", async () => {
    render(
      <MemoryRouter initialEntries={["/class"]}>
        <Routes>
          <Route path="/class" element={<ClassPage />} />
          <Route path="/details/:slug" element={<div>chi tiết đã mở</div>} />
        </Routes>
      </MemoryRouter>);
    const headings = await screen.findAllByRole("heading", { level: 2 });
    expect(headings.map((h) => h.textContent)).toEqual([expect.stringContaining("高等部3年"), expect.stringContaining("高等部1年")]);
    expect(screen.getByText(/A組/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("link", { name: "Special Week" }));
    expect(await screen.findByText("chi tiết đã mở")).toBeInTheDocument();
  });
  it("searches by character name and shows counts", async () => {
    render(<MemoryRouter><ClassPage /></MemoryRouter>);
    expect(await screen.findByText("Đang hiện 2/2 lớp · 2/2 nhân vật")).toBeInTheDocument();
    await userEvent.type(screen.getByRole("searchbox"), "special");
    expect(screen.getByText("Đang hiện 1/2 lớp · 1/2 nhân vật")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Special Week" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Oguri Cap" })).not.toBeInTheDocument();
  });

  it("searches by class name without accents and clears the filter", async () => {
    render(<MemoryRouter><ClassPage /></MemoryRouter>);
    await screen.findByText(/Đang hiện 2\/2 lớp/);
    await userEvent.type(screen.getByRole("searchbox"), "lop b");
    expect(screen.getByRole("link", { name: "Oguri Cap" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Special Week" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Xóa bộ lọc" }));
    expect(screen.getByRole("link", { name: "Special Week" })).toBeInTheDocument();
  });

  it("shows an empty state when nothing matches", async () => {
    render(<MemoryRouter><ClassPage /></MemoryRouter>);
    await screen.findByText(/Đang hiện 2\/2 lớp/);
    await userEvent.type(screen.getByRole("searchbox"), "zzzz");
    expect(screen.getByText(/Không có lớp hay nhân vật nào khớp/)).toBeInTheDocument();
    expect(screen.getByText("Đang hiện 0/2 lớp · 0/2 nhân vật")).toBeInTheDocument();
  });
});
