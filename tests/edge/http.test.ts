import { describe, expect, it } from "vitest";
import { handleOptions, json } from "../../supabase/functions/_shared/http.ts";

describe("http", () => {
  it("handleOptions returns 204 with CORS headers for OPTIONS", () => {
    const res = handleOptions(new Request("https://x.test", { method: "OPTIONS" }))!;
    expect(res.status).toBe(204);
    const allow = res.headers.get("access-control-allow-headers")!;
    expect(allow).toContain("x-team-passcode");
    expect(allow).toContain("content-type");
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
  });
  it("handleOptions returns null for other methods", () => {
    expect(handleOptions(new Request("https://x.test", { method: "POST" }))).toBeNull();
  });
  it("json sets status and CORS headers", async () => {
    const res = json({ a: 1 }, 201);
    expect(res.status).toBe(201);
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    expect(await res.json()).toEqual({ a: 1 });
  });
});
