import { describe, expect, it, vi } from "vitest";
import { buildPrompt, translateToVi, TranslateError } from "../../supabase/functions/_shared/translate.ts";

const f = (r: Response) => vi.fn(async () => r) as unknown as typeof fetch & ReturnType<typeof vi.fn>;

describe("translate", () => {
  it("empty text returns \"\" and fetch not called", async () => {
    const fetchFn = f(new Response("{}"));
    expect(await translateToVi("   ", { apiKey: "k", fetchFn })).toBe("");
    expect(await translateToVi("", { apiKey: "k", fetchFn })).toBe("");
    expect(fetchFn).not.toHaveBeenCalled();
  });
  it("prompt contains tiếng Việt and the source text", () => {
    const p = buildPrompt("Hello Special Week");
    expect(p).toContain("tiếng Việt");
    expect(p).toContain("Hello Special Week");
    expect(p).toContain("\n---\nHello Special Week");
  });
  it("calls Gemini and reads the first candidate", async () => {
    const body = { candidates: [{ content: { parts: [{ text: " Xin chào " }] } }] };
    const fetchFn = f(new Response(JSON.stringify(body)));
    const out = await translateToVi("Hello", { apiKey: "KEY", fetchFn });
    expect(out).toBe("Xin chào");
    const [url, init] = (fetchFn as any).mock.calls[0];
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent");
    expect(init.headers["x-goog-api-key"]).toBe("KEY");
    expect(init.method).toBe("POST");
  });
  it("uses the given model", async () => {
    const body = { candidates: [{ content: { parts: [{ text: "x" }] } }] };
    const fetchFn = f(new Response(JSON.stringify(body)));
    await translateToVi("Hello", { apiKey: "K", model: "gemini-x", fetchFn });
    expect((fetchFn as any).mock.calls[0][0]).toContain("models/gemini-x:generateContent");
  });
  it("429 throws TranslateError quota", async () => {
    const fetchFn = f(new Response("{}", { status: 429 }));
    const err = await translateToVi("Hello", { apiKey: "k", fetchFn }).catch((e) => e);
    expect(err).toBeInstanceOf(TranslateError);
    expect(err.code).toBe("quota");
  });
  it("network error throws TranslateError failed", async () => {
    const fetchFn = vi.fn(async () => { throw new TypeError("net"); }) as unknown as typeof fetch;
    const err = await translateToVi("Hi", { apiKey: "k", fetchFn }).catch((e) => e);
    expect(err).toBeInstanceOf(TranslateError);
    expect(err.code).toBe("failed");
  });
  it("other failures and empty candidates throw TranslateError failed", async () => {
    const e1 = await translateToVi("Hi", { apiKey: "k", fetchFn: f(new Response("{}", { status: 500 })) }).catch((e) => e);
    expect(e1.code).toBe("failed");
    const e2 = await translateToVi("Hi", { apiKey: "k", fetchFn: f(new Response("{}")) }).catch((e) => e);
    expect(e2).toBeInstanceOf(TranslateError);
    expect(e2.code).toBe("failed");
  });
});
