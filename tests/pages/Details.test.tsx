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
  { slug: "special-week", nameEn: "Special Week", nameJp: "スペシャルウィーク", image: "data/img/special-week.webp", dorm: "Miho", year: "高等部1年", schoolClass: "A組", birthday: "May 2",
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
});
