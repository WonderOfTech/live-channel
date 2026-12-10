import { validateImage } from "../../src/lib/image";

const f = (type: string, name = "a", size = 10) => {
  const file = new File([new Uint8Array(size)], name, { type });
  return file;
};

describe("validateImage", () => {
  it("rejects image/heic with message mentioning JPG/PNG/WebP", () => {
    expect(validateImage(f("image/heic", "a.heic"))).toMatch(/JPG\/PNG\/WebP/);
  });
  it("accepts image/png", () => {
    expect(validateImage(f("image/png", "a.png"))).toBeNull();
  });
  it("accepts jpeg and webp, rejects gif", () => {
    expect(validateImage(f("image/jpeg"))).toBeNull();
    expect(validateImage(f("image/webp"))).toBeNull();
    expect(validateImage(f("image/gif"))).not.toBeNull();
  });
  it("rejects empty type with heic extension", () => {
    expect(validateImage(f("", "IMG_1.HEIC"))).toMatch(/JPG\/PNG\/WebP/);
  });
});
