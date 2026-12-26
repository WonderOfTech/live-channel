import { fetchWithTimeout, TimeoutError, withTimeout } from "../../src/lib/timeout";

describe("timeout helpers", () => {
  it("withTimeout resolves fast work and rejects slow work", async () => {
    await expect(withTimeout(Promise.resolve(42), 1000)).resolves.toBe(42);
    await expect(withTimeout(new Promise(() => {}), 10)).rejects.toBeInstanceOf(TimeoutError);
  });

  it("fetchWithTimeout aborts and reports a timeout", async () => {
    const slow = vi.fn((_input: unknown, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      }),
    );
    await expect(fetchWithTimeout(slow as unknown as typeof fetch, "https://example.test", {}, 10))
      .rejects.toBeInstanceOf(TimeoutError);
  });
});
