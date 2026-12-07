import { describe, expect, it } from "vitest";

import { initials, monogram } from "./initials";

// The names break-ui throws at every face and mark (src/map/stressData.ts).
describe("initials", () => {
  it("never splits an emoji or a ZWJ sequence into half a character", () => {
    expect(initials("🦊 Fox")).toBe("F");
    expect(initials("👩🏽‍💻 Priya")).toBe("P");
  });

  it("ignores leading, trailing and repeated spaces", () => {
    expect(initials("  Sam   Lee ")).toBe("SL");
  });

  it("uppercases and keeps accents and non-Latin scripts whole", () => {
    expect(initials("dana")).toBe("D");
    expect(initials("Ólafur Darri Ólafsson")).toBe("ÓD");
    expect(initials("Đặng Thị Ngọc Hân")).toBe("ĐT");
    expect(initials("王秀英")).toBe("王");
  });
});

describe("monogram", () => {
  it("takes two words' first letters, or a single word's first two", () => {
    expect(monogram("Kaleida Health")).toBe("KH");
    expect(monogram("Wegmans")).toBe("WE");
    expect(monogram("WGRZ-TV / TEGNA")).toBe("WT");
  });

  it("skips an emoji word and reads whole characters", () => {
    expect(monogram("🦊 Fox & Hound Digital")).toBe("FH");
    expect(monogram("王秀英科技")).toBe("王秀");
    expect(monogram("  dana   lee  ")).toBe("DL");
  });

  it("falls back to letters and figures when no word starts with a letter", () => {
    expect(monogram("1-800 4321")).toBe("18");
    expect(monogram("🦊")).toBe("");
  });
});
