import { describe, expect, it } from "vitest";

import { needOf, needsOf, needWords, type NeedReading } from "./needs";

const reading = (
  sinceEvidence: number | null,
  pace: number | null = 1,
  progress = true,
): NeedReading => ({
  sinceEvidence,
  quiet: sinceEvidence !== null && sinceEvidence >= 14,
  reports: { progress, live: false, saved: false },
  measures: { pace: [pace] },
});

describe("needOf", () => {
  it("says nothing about a project going as usual", () => {
    expect(needOf("a", reading(0))).toBeNull();
    expect(needOf("a", reading(3, 0.95))).toBeNull();
  });

  it("names a week slower than usual", () => {
    expect(needOf("a", reading(1, 0.38))).toEqual({
      kind: "slow",
      id: "a",
      pace: 0.38,
    });
  });

  it("says when a project goes quiet if nothing lands", () => {
    expect(needOf("a", reading(10))).toEqual({
      kind: "nearly",
      id: "a",
      inDays: 4,
    });
  });

  it("names newly quiet projects and leaves months-quiet ones to the fold", () => {
    expect(needOf("a", reading(18))).toEqual({
      kind: "quiet",
      id: "a",
      days: 18,
    });
    expect(needOf("a", reading(70))).toBeNull();
  });

  it("says nothing without a source that reports progress", () => {
    expect(needOf("a", reading(30, 0.1, false))).toBeNull();
    expect(needOf("a", undefined)).toBeNull();
    expect(needOf("a", reading(null))).toBeNull();
  });
});

describe("needsOf", () => {
  it("puts what can still be saved first", () => {
    const needs = needsOf(["q", "s", "n", "ok"], {
      q: reading(20),
      s: reading(1, 0.5),
      n: reading(12),
      ok: reading(0),
    });
    expect(needs.map((need) => need.id)).toEqual(["n", "s", "q"]);
  });
});

describe("needWords", () => {
  it("says the days since anything new, never when it went quiet", () => {
    expect(needWords({ kind: "slow", id: "a", pace: 0.38 })).toBe(
      "Going at 38% of its usual pace this week",
    );
    expect(needWords({ kind: "nearly", id: "a", inDays: 1 })).toBe(
      "Nothing new in 13 days",
    );
    expect(needWords({ kind: "quiet", id: "a", days: 18 })).toBe(
      "Nothing new in 18 days",
    );
  });
});
