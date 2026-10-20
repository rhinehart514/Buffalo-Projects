import { describe, expect, it } from "vitest";

import { lastChecked } from "./OrganizationPublicView";

function source(
  observedAt: string,
  status: "observed" | "connected" | "failed" = "observed",
) {
  return {
    sourceId: `source:${observedAt}`,
    ownerName: "Source owner",
    canonicalUrl: "https://example.org/careers",
    observedAt,
    status,
  };
}

describe("lastChecked", () => {
  const now = new Date("2026-10-20T19:00:00.000Z");

  it("names today's newest read in Buffalo time and calls it fresh", () => {
    expect(
      lastChecked(
        [
          source("2026-10-20T11:17:13.806Z"),
          source("2026-10-19T11:17:00.000Z"),
        ],
        now,
      ),
    ).toEqual({ label: "today at 7:17 AM", fresh: true });
  });

  it("falls back to the date and goes stale after a day", () => {
    expect(lastChecked([source("2026-10-18T11:17:00.000Z")], now)).toEqual({
      label: "Oct 18",
      fresh: false,
    });
  });

  it("says nothing without a readable source time", () => {
    expect(lastChecked([], now)).toBeNull();
    expect(lastChecked([source("not a date")], now)).toBeNull();
    expect(
      lastChecked([source("2026-10-20T11:17:00.000Z", "failed")], now),
    ).toBeNull();
  });
});
