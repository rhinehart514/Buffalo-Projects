import { describe, expect, it } from "vitest";

import { checkedAgo } from "./checkedAgo";

import { timeAgo } from "@/time/ago";

const NOW = Date.parse("2026-12-08T15:00:00Z");
const before = (ms: number) => new Date(NOW - ms).toISOString();

describe("checkedAgo", () => {
  it("says how long ago a source was read, in words", () => {
    expect(checkedAgo(before(20_000), NOW)).toBe("checked just now");
    expect(checkedAgo(before(60_000), NOW)).toBe("checked 1 minute ago");
    expect(checkedAgo(before(3 * 3_600_000), NOW)).toBe("checked 3 hours ago");
    expect(checkedAgo(before(30 * 3_600_000), NOW)).toBe("checked yesterday");
    expect(checkedAgo(before(4 * 86_400_000), NOW)).toBe("checked 4 days ago");
    expect(timeAgo("2026-11-01T15:00:00Z", NOW)).toBe("Nov 1");
  });

  it("never claims a check that did not happen", () => {
    expect(checkedAgo(null, NOW)).toBe("not checked yet");
    expect(timeAgo("not a date", NOW)).toBe("not yet");
  });
});
