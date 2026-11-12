import { describe, expect, it } from "vitest";

import { answerLine, isFreshAnswer, shortDay } from "./employerAnswer";

describe("an employer's answer", () => {
  it("reads as the exact line job seekers will see", () => {
    expect(answerLine("Moog", "still_hiring", "2026-11-10T17:00:00.000Z")).toBe(
      "Moog said Nov 10: still hiring.",
    );
    expect(answerLine("Moog", "filled", "2026-11-10T17:00:00.000Z")).toBe(
      "Moog said Nov 10: filled.",
    );
    expect(answerLine("Moog", "always_open", "2026-11-10T17:00:00.000Z")).toBe(
      "Moog said Nov 10: always hiring for this.",
    );
  });

  it("dates in Buffalo time", () => {
    expect(shortDay("2026-11-11T03:30:00.000Z")).toBe("Nov 10");
  });

  it("stops showing thirty days on", () => {
    const at = "2026-11-10T12:00:00.000Z";
    const day = (n: number) => Date.parse(at) + n * 86_400_000;
    expect(isFreshAnswer(at, day(30))).toBe(true);
    expect(isFreshAnswer(at, day(31))).toBe(false);
    expect(isFreshAnswer(at, day(-2))).toBe(false);
    expect(isFreshAnswer("not a date", day(1))).toBe(false);
  });
});
