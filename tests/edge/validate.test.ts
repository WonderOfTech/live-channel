import { describe, expect, it } from "vitest";
import {
  artistLabel, cleanText, detectImage, expectedHandle, isTrashTable, isUuid, normalizeHandle, permissionPatch, postLabel,
  proofLabel, readJsonBody, wrongSourceMessage, HttpError,
} from "../../supabase/functions/_shared/validate.ts";

describe("validate", () => {
  it("whitelists trash tables", () => {
    expect(isTrashTable("posts")).toBe(true);
    expect(isTrashTable("permission_proofs")).toBe(true);
    expect(isTrashTable("artists")).toBe(true);
    expect(isTrashTable("passcode_failures")).toBe(false);
    expect(isTrashTable("posts; drop table posts")).toBe(false);
    expect(isTrashTable(undefined)).toBe(false);
  });
  it("validates uuid", () => {
    expect(isUuid("123e4567-e89b-12d3-a456-426614174000")).toBe(true);
    expect(isUuid("x")).toBe(false);
  });
  it("cleans and caps text", () => {
    expect(cleanText("  hi  ", 10)).toBe("hi");
    expect(cleanText("abcdef", 3)).toBe("abc");
    expect(cleanText(5, 3)).toBe("");
  });
  it("normalizes handles and expected source handle", () => {
    expect(normalizeHandle("@Foo_1")).toBe("foo_1");
    expect(normalizeHandle("bad handle")).toBeNull();
    expect(expectedHandle("uma_jp")).toBe("uma_musu");
    expect(expectedHandle("uma_en")).toBe("umamusume_eng");
    expect(expectedHandle("artist", "@Bar")).toBe("bar");
    expect(expectedHandle("artist")).toBeNull();
    expect(wrongSourceMessage("bar")).toBe("Link này không thuộc tài khoản @bar");
  });
  it("detects images by magic bytes", () => {
    expect(detectImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))?.ext).toBe("jpg");
    expect(detectImage(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0]))?.ext).toBe("png");
    const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
    expect(detectImage(webp)?.mime).toBe("image/webp");
    expect(detectImage(new TextEncoder().encode("GIF89a......"))).toBeNull();
    expect(detectImage(new Uint8Array())).toBeNull();
  });
  it("builds permission edit patches from whitelisted fields only", () => {
    expect(permissionPatch("artists", { displayName: " ND ", addedBy: " Live ", handle: "evil" }))
      .toEqual({ display_name: "ND", added_by: "Live" });
    expect(permissionPatch("artists", { displayName: "ND", addedBy: "" })).toEqual({ display_name: "ND", added_by: null });
    expect(() => permissionPatch("artists", { displayName: "  " })).toThrow(HttpError);
    expect(permissionPatch("permission_proofs", { note: "", uploadedBy: "Buu", image_path: "x" }))
      .toEqual({ note: null, uploaded_by: "Buu" });
    expect(() => permissionPatch("posts", {})).toThrow(HttpError);
  });
  it("builds labels", () => {
    expect(postLabel("a".repeat(100), null)).toBe("a".repeat(60) + "…");
    expect(postLabel("", "https://x.com/a/status/1")).toBe("https://x.com/a/status/1");
    expect(proofLabel("foo", "ok")).toBe("@foo — ok");
    expect(proofLabel("foo", null)).toBe("@foo");
    expect(artistLabel("Foo", "foo_x")).toBe("Foo (@foo_x)");
  });
  it("rejects non-object json bodies", async () => {
    const mk = (b: string) => new Request("https://x.test", { method: "POST", body: b });
    await expect(readJsonBody(mk("nope"))).rejects.toBeInstanceOf(HttpError);
    await expect(readJsonBody(mk("[1]"))).rejects.toBeInstanceOf(HttpError);
    expect(await readJsonBody(mk('{"a":1}'))).toEqual({ a: 1 });
  });
});
