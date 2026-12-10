import { describe, expect, it } from "vitest";

import { timeAgo } from "./ago";

const NOW = Date.parse("2026-12-10T17:00:00Z");
const before = (ms: number) => new Date(NOW - ms).toISOString();
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe("timeAgo", () => {
  it("reads in words for people", () => {
    expect(timeAgo(before(20_000), NOW)).toBe("just now");
    expect(timeAgo(before(MIN), NOW)).toBe("1 minute ago");
    expect(timeAgo(before(3 * HOUR), NOW)).toBe("3 hours ago");
    expect(timeAgo(before(30 * HOUR), NOW)).toBe("yesterday");
    expect(timeAgo(before(4 * DAY), NOW)).toBe("4 days ago");
    expect(timeAgo("2026-11-01T15:00:00Z", NOW)).toBe("Nov 1");
    expect(timeAgo("2025-11-01T15:00:00Z", NOW)).toBe("Nov 1, 2025");
    expect(timeAgo(null, NOW)).toBe("not yet");
    expect(timeAgo("not a date", NOW)).toBe("not yet");
  });

  it("reads short for status lines, then months", () => {
    expect(timeAgo(before(30_000), NOW, "short")).toBe("just now");
    expect(timeAgo(before(90_000), NOW, "short")).toBe("1 min ago");
    expect(timeAgo(before(6 * HOUR), NOW, "short")).toBe("6 h ago");
    expect(timeAgo(before(3 * DAY), NOW, "short")).toBe("3 d ago");
    expect(timeAgo(before(59 * DAY), NOW, "short")).toBe("59 d ago");
    expect(timeAgo(before(65 * DAY), NOW, "short")).toBe("2 mo ago");
    expect(timeAgo(null, NOW, "short")).toBe("");
  });

  it("reads short for admin tables, then the date", () => {
    expect(timeAgo(before(90_000), NOW, "shortDate")).toBe("just now");
    expect(timeAgo(before(12 * MIN), NOW, "shortDate")).toBe("12 min ago");
    expect(timeAgo(before(5 * HOUR), NOW, "shortDate")).toBe("5 h ago");
    expect(timeAgo(before(13 * DAY), NOW, "shortDate")).toBe("13 d ago");
    expect(timeAgo(before(20 * DAY), NOW, "shortDate")).toMatch(/^Nov \d+$/u);
    expect(timeAgo(undefined, NOW, "shortDate")).toBe("");
  });

  it("treats a future time as now", () => {
    expect(timeAgo(new Date(NOW + HOUR).toISOString(), NOW, "short")).toBe(
      "just now",
    );
  });
});
