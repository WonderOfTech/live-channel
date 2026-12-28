import { cachedCharacters, clearStaticDataCache, loadCharacters } from "../../src/lib/characters";
import { clearWorklogCache, fetchWorklog } from "../../src/lib/schedule";

describe("session caches", () => {
  beforeEach(() => {
    clearStaticDataCache();
    clearWorklogCache();
    vi.unstubAllGlobals();
  });

  it("loadCharacters fetches once within the TTL and exposes the cached value", async () => {
    const fetchFn = vi.fn(() => Promise.resolve({
      ok: true,
      json: () => Promise.resolve([{ slug: "a", nameEn: "A", image: "a.png", sources: [] }]),
    }));
    vi.stubGlobal("fetch", fetchFn);
    await loadCharacters();
    await loadCharacters();
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(cachedCharacters()?.[0].nameEn).toBe("A");
    await loadCharacters(true);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it("fetchWorklog caches ok/missing results but force bypasses the cache", async () => {
    const d = new Date(2026, 11, 26);
    const fetchFn = vi.fn(() => Promise.resolve({ ok: true, text: () => Promise.resolve("") }));
    const first = await fetchWorklog(d, fetchFn as unknown as typeof fetch);
    const second = await fetchWorklog(d, fetchFn as unknown as typeof fetch);
    expect(first.status).toBe("missing");
    expect(second.status).toBe("missing");
    expect(fetchFn).toHaveBeenCalledTimes(1);
    await fetchWorklog(d, fetchFn as unknown as typeof fetch, { force: true });
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });
});
