import { callFn, ApiError } from "../../src/lib/api";
import { getPasscode, setPasscode } from "../../src/lib/passcode";

function stubFetch(status: number, body: unknown) {
  const fn = vi.fn(() =>
    Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) }),
  );
  vi.stubGlobal("fetch", fn);
  return fn;
}

describe("callFn", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubEnv("VITE_SUPABASE_URL", "https://x.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "anon");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("callFn sends x-team-passcode", async () => {
    setPasscode("abc");
    const fn = stubFetch(200, { ok: true });
    await expect(callFn("add-post", { a: 1 })).resolves.toEqual({ ok: true });
    const [url, init] = fn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://x.supabase.co/functions/v1/add-post");
    expect((init.headers as Record<string, string>)["x-team-passcode"]).toBe("abc");
    expect(init.body).toBe(JSON.stringify({ a: 1 }));
  });

  it("on error wrong it clears stored passcode and throws ApiError code wrong", async () => {
    setPasscode("bad");
    stubFetch(401, { error: "wrong", message: "Sai mã team" });
    const err = (await callFn("add-post", {}).catch((e: unknown) => e)) as ApiError;
    expect(err).toBeInstanceOf(ApiError);
    expect(err.code).toBe("wrong");
    expect(err.message).toBe("Sai mã team");
    expect(getPasscode()).toBeNull();
  });

  it("locked error message passes through", async () => {
    setPasscode("x");
    stubFetch(429, { error: "locked", message: "Bạn đã bị khóa, thử lại sau 15 phút" });
    const err = (await callFn("add-post", {}).catch((e: unknown) => e)) as ApiError;
    expect(err.code).toBe("locked");
    expect(err.message).toBe("Bạn đã bị khóa, thử lại sau 15 phút");
    expect(getPasscode()).toBe("x");
  });
});
