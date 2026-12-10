import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Modal from "../../src/components/Modal";

describe("Modal", () => {
  it("stacked modals: Escape closes only the top one", async () => {
    const user = userEvent.setup();
    const a = vi.fn();
    const b = vi.fn();
    render(
      <>
        <Modal open title="A" onClose={a}><input aria-label="a" /></Modal>
        <Modal open title="B" onClose={b}><input aria-label="b" /></Modal>
      </>,
    );
    await user.keyboard("{Escape}");
    expect(b).toHaveBeenCalledTimes(1);
    expect(a).not.toHaveBeenCalled();
    expect(screen.getAllByRole("dialog")).toHaveLength(2);
  });
});
