import { describe, expect, it } from "vitest";

import { describeAge, instantMs, newestInstant } from "./freshness";

const NOW = Date.parse("2026-10-31T16:00:00.000Z");
const daysAgo = (days: number) =>
  new Date(NOW - days * 86_400_000).toISOString();

describe("describeAge", () => {
  it.each([
    [0, "live", "today"],
    [1, "live", "yesterday"],
    [6, "live", "6 days ago"],
    [7, "live", "7 days ago"],
    [20, "recent", "2 weeks ago"],
    [30, "recent", "4 weeks ago"],
    [61, "aging", "8 weeks ago"],
    [75, "aging", "2 months ago"],
    [200, "stale", "6 months ago"],
    [700, "stale", "over a year ago"],
  ] as const)("%s days old reads %s, %s", (days, tone, ago) => {
    expect(describeAge(daysAgo(days), NOW)).toMatchObject({ tone, ago, days });
  });

  it("never hides how old something is", () => {
    expect(describeAge(daysAgo(900), NOW)?.ago).toBe("over a year ago");
  });

  it("names the Buffalo calendar day and adds the year only when it differs", () => {
    expect(describeAge("2026-10-28T03:00:00.000Z", NOW)?.date).toBe("Oct 27");
    expect(describeAge("2025-03-02T17:00:00.000Z", NOW)?.date).toBe(
      "Mar 2, 2025",
    );
  });

  it("clamps a future instant to today and ignores unreadable input", () => {
    expect(describeAge(new Date(NOW + 3 * 86_400_000), NOW)).toMatchObject({
      days: 0,
      tone: "live",
    });
    expect(describeAge("not a date", NOW)).toBeNull();
    expect(describeAge(null, NOW)).toBeNull();
    expect(describeAge(undefined, NOW)).toBeNull();
  });
});

describe("instantMs and newestInstant", () => {
  it("reads strings, numbers and dates", () => {
    expect(instantMs("2026-10-31T16:00:00.000Z")).toBe(NOW);
    expect(instantMs(NOW)).toBe(NOW);
    expect(instantMs(new Date(NOW))).toBe(NOW);
    expect(instantMs("")).toBeNull();
  });

  it("picks the newest readable instant", () => {
    expect(newestInstant([daysAgo(9), "nope", daysAgo(2), null])).toBe(
      Date.parse(daysAgo(2)),
    );
    expect(newestInstant([null, undefined])).toBeNull();
  });
});
