import { act, renderHook } from "@testing-library/react";
import { useFontsReady } from "../../src/lib/useFontsReady";

function setFonts(value: unknown) {
  Object.defineProperty(document, "fonts", { value, configurable: true });
}

describe("useFontsReady", () => {
  afterEach(() => {
    vi.useRealTimers();
    Reflect.deleteProperty(document, "fonts");
  });

  it("is ready when document.fonts is undefined", () => {
    setFonts(undefined);
    expect(renderHook(() => useFontsReady()).result.current).toBe(true);
  });

  it("becomes ready after the safety timeout if fonts never settle", () => {
    vi.useFakeTimers();
    setFonts({ ready: new Promise(() => {}) });
    const { result } = renderHook(() => useFontsReady());
    expect(result.current).toBe(false);
    act(() => { vi.advanceTimersByTime(3999); });
    expect(result.current).toBe(false);
    act(() => { vi.advanceTimersByTime(1); });
    expect(result.current).toBe(true);
  });

  it("becomes ready when fonts resolve", async () => {
    setFonts({ ready: Promise.resolve() });
    const { result } = renderHook(() => useFontsReady());
    await vi.waitFor(() => expect(result.current).toBe(true));
  });

  it("becomes ready when fonts rejects", async () => {
    setFonts({ ready: Promise.reject(new Error("x")) });
    const { result } = renderHook(() => useFontsReady());
    await vi.waitFor(() => expect(result.current).toBe(true));
  });
});
