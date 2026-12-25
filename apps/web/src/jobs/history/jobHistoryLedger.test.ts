import { describe, expect, it } from "vitest";

import { collectionHoldsIndex, recentPeakOpenings } from "./jobHistoryLedger";

describe("collectionHoldsIndex", () => {
  it("keeps any page at or above the minimum", () => {
    expect(collectionHoldsIndex("location", "buffalo", 3, 3)).toBe(true);
  });

  it("never holds a page with no openings", () => {
    expect(collectionHoldsIndex("employer", "m-and-t-bank", 0, 3)).toBe(false);
  });

  it("does not hold town pages, which the history cannot place", () => {
    expect(collectionHoldsIndex("location", "buffalo", 2, 3)).toBe(false);
  });

  it("does not hold an employer the history never saw", () => {
    expect(collectionHoldsIndex("employer", "no-such-employer", 1, 3)).toBe(
      false,
    );
  });
});

describe("recentPeakOpenings", () => {
  const open = (listedAt: string, removedAt: string | null = null) => ({
    employer: "Acme Tools",
    sector: "Manufacturing",
    intervals: [{ listedAt, removedAt }],
  });

  it("keeps the most openings any refresh in the last two weeks showed", () => {
    const peaks = recentPeakOpenings({
      updatedAt: "2026-12-04T12:00:00.000Z",
      // The 11/01 refresh is older than two weeks, so its 4 openings don't count.
      snapshots: [
        "2026-11-01T12:00:00.000Z",
        "2026-11-25T12:00:00.000Z",
        "2026-12-04T12:00:00.000Z",
      ],
      jobs: {
        a: open("2026-10-20T12:00:00.000Z"),
        b: open("2026-10-20T12:00:00.000Z", "2026-11-30T12:00:00.000Z"),
        c: open("2026-10-20T12:00:00.000Z", "2026-11-30T12:00:00.000Z"),
        d: open("2026-10-20T12:00:00.000Z", "2026-11-10T12:00:00.000Z"),
      },
    });
    expect(peaks.get("employer:acme-tools")).toBe(3);
    expect(peaks.get("sector:manufacturing")).toBe(3);
  });
});
