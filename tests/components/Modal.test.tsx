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
  it("keeps Tab focus inside the dialog", async () => {
    const user = userEvent.setup();
    render(
      <Modal open title="Trap" onClose={() => {}}>
        <button type="button">First</button>
        <button type="button">Last</button>
      </Modal>,
    );
    const first = screen.getByRole("button", { name: "First" });
    const last = screen.getByRole("button", { name: "Last" });
    last.focus();
    await user.tab();
    expect(first).toHaveFocus();
    await user.tab({ shift: true });
    expect(last).toHaveFocus();
  });

});
