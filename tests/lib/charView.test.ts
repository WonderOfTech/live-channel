import { formatBirthday, formatHeight } from "../../src/lib/charView";

describe("formatBirthday", () => {
  it("converts English month names to Vietnamese", () => {
    expect(formatBirthday("Apr 30")).toBe("30 tháng 4");
    expect(formatBirthday("December 25")).toBe("25 tháng 12");
    expect(formatBirthday("May 2")).toBe("2 tháng 5");
  });
  it("passes unknown formats through", () => {
    expect(formatBirthday("30/4")).toBe("30/4");
    expect(formatBirthday("Unknown")).toBe("Unknown");
  });
});

describe("formatHeight", () => {
  it("adds a space before cm", () => {
    expect(formatHeight("165cm")).toBe("165 cm");
    expect(formatHeight("165 cm")).toBe("165 cm");
  });
  it("passes unknown formats through", () => {
    expect(formatHeight("tall")).toBe("tall");
  });
});
