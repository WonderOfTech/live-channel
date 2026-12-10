import { render, screen } from "@testing-library/react";
import Trash from "../../src/pages/Trash";
import * as api from "../../src/lib/api";

vi.mock("../../src/lib/api", async () => {
  const actual = await vi.importActual<typeof import("../../src/lib/api")>("../../src/lib/api");
  return { ...actual, listTrash: vi.fn() };
});

describe("Trash", () => {
  it("shows an error with retry, not the empty state, when loading fails", async () => {
    localStorage.setItem("lyc.passcode", "pw");
    vi.mocked(api.listTrash).mockRejectedValue(new api.ApiError("network", "Không kết nối được máy chủ, thử lại sau"));
    render(<Trash />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Không kết nối");
    expect(screen.getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
    expect(screen.queryByText("Thùng rác trống.")).not.toBeInTheDocument();
  });
});
