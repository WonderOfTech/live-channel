import { act, fireEvent, render, screen } from "@testing-library/react";
import type XTimelineType from "../../src/components/XTimeline";

let XTimeline: typeof XTimelineType;
const script = () => document.head.querySelector<HTMLScriptElement>('script[src="https://platform.twitter.com/widgets.js"]');

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  document.head.querySelectorAll('script[src="https://platform.twitter.com/widgets.js"]').forEach((s) => s.remove());
  delete (window as any).twttr;
  XTimeline = (await import("../../src/components/XTimeline")).default;
});

afterEach(() => {
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
});

describe("XTimeline", () => {
  it("shows a direct link while loading and a fallback after timeout", async () => {
    render(<XTimeline handle="uma_musu" timeoutMs={1000} />);
    expect(screen.getByRole("link", { name: "Mở @uma_musu trên X" })).toHaveAttribute("href", "https://x.com/uma_musu");
    expect(script()).not.toBeNull();

    await act(async () => {
      vi.advanceTimersByTime(1000);
    });

    expect(screen.getByRole("alert")).toHaveTextContent("Không tải được timeline nhúng của @uma_musu");
    expect(screen.getByRole("link", { name: "Mở @uma_musu trên X" })).toBeInTheDocument();
    expect(screen.queryByText(/Đang tải @uma_musu/)).not.toBeInTheDocument();
  });

  it("fails immediately when the widget script errors and can retry", async () => {
    render(<XTimeline handle="umamusume_eng" timeoutMs={10000} />);
    await act(async () => {
      script()?.dispatchEvent(new Event("error"));
      await Promise.resolve();
    });
    expect(screen.getByRole("alert")).toHaveTextContent("Không tải được timeline nhúng");

    fireEvent.click(screen.getByRole("button", { name: "Thử tải lại timeline" }));
    expect(screen.getByText(/Đang chờ X tải timeline/)).toBeInTheDocument();
    expect(script()).not.toBeNull();
  });

  it("becomes ready when the widget replaces the anchor with a visible iframe", async () => {
    (window as any).twttr = {
      widgets: {
        load: (el: HTMLElement) => {
          const iframe = document.createElement("iframe");
          iframe.getBoundingClientRect = () => ({ height: 600 }) as DOMRect;
          el.replaceChildren(iframe);
        },
      },
    };
    render(<XTimeline handle="uma_musu" timeoutMs={1000} />);
    await act(async () => {
      script()?.dispatchEvent(new Event("load"));
      await Promise.resolve();
    });
    expect(screen.queryByText(/Đang chờ X tải timeline/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Mở @uma_musu trên X" })).toBeInTheDocument();
  });
  it("recovers when the handle changes after a failure", async () => {
    const { rerender } = render(<XTimeline handle="uma_musu" timeoutMs={1000} />);
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByRole("alert")).toBeInTheDocument();

    rerender(<XTimeline handle="umamusume_eng" timeoutMs={1000} />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByText(/Đang chờ X tải timeline/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Mở @umamusume_eng trên X" })).toHaveAttribute(
      "href",
      "https://x.com/umamusume_eng",
    );
  });

});
