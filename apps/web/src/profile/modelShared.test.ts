import { describe, expect, it } from "vitest";

import { initials } from "./modelShared";

describe("initials", () => {
  it("takes the first letter of the first two words", () => {
    expect(initials("Jamal Reed")).toBe("JR");
    expect(initials("Mary Jane Watson")).toBe("MJ");
  });

  it("drops a parenthetical", () => {
    expect(initials("Jacob (local design sandbox)")).toBe("J");
    expect(initials("(Acme) Tasha Okafor")).toBe("TO");
  });

  it("skips an emoji or symbol standing as a word", () => {
    expect(initials("🔥 Fire Co")).toBe("FC");
    expect(initials("Ana – Studio")).toBe("AS");
  });

  it("reads a single name and an empty one", () => {
    expect(initials("Madonna")).toBe("M");
    expect(initials("")).toBe("");
  });

  it("reads non-Latin names by whole characters", () => {
    expect(initials("山田 太郎")).toBe("山太");
    expect(initials("élodie Ørsted")).toBe("ÉØ");
  });

  it("counts a number as a letter", () => {
    expect(initials("43North")).toBe("4");
  });
});
