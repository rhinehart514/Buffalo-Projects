import { describe, expect, it } from "vitest";

import type { JobHistory, JobHistoryRecord } from "./jobHistory";
import {
  buffaloDaysSince,
  listedAtSourceStart,
  medianDaysListed,
  MIN_DAYS_LISTED_SAMPLE,
} from "./listingTenure";

const START = "2026-09-01T15:00:00.000Z";
const DAY_MS = 86_400_000;
const day = (offset: number) =>
  new Date(Date.parse(START) + offset * DAY_MS).toISOString();

function record(
  spans: Array<[listedAt: string, removedAt: string | null]>,
  overrides: Partial<JobHistoryRecord> = {},
): JobHistoryRecord {
  return {
    sourceId: "acme",
    employer: "Acme Corp",
    canonicalEmployer: "acme",
    title: "Analyst",
    regional: true,
    sector: "technology",
    workMode: "onsite",
    seniority: null,
    degree: null,
    occupation: null,
    pay: null,
    intervals: spans.map(([listedAt, removedAt]) => ({ listedAt, removedAt })),
    ...overrides,
  };
}

/** Acme's source was first read on day 0; `closed` postings opened on day 1. */
function history(closed: number): JobHistory {
  return {
    updatedAt: day(50),
    snapshots: Array.from({ length: 51 }, (_, offset) => day(offset)),
    jobs: Object.fromEntries([
      ["acme:onboarded", record([[day(0), day(40)]])],
      ["acme:open", record([[day(2), null]])],
      ...Array.from(
        { length: closed },
        (_, index) =>
          [`acme:${index}`, record([[day(1), day(2 + index * 2)]])] as const,
      ),
    ]),
  };
}

const ACME = (entry: JobHistoryRecord) => entry.employer === "Acme Corp";

describe("medianDaysListed", () => {
  it("takes the median over postings that came down after the source was read", () => {
    // Closed after 1, 3, 5, ... 19 days; the onboarded and open postings are left out.
    expect(medianDaysListed(history(MIN_DAYS_LISTED_SAMPLE), ACME)).toEqual({
      days: 10,
      postings: 10,
      since: "2026-09-01",
    });
  });

  it("hides the figure below the minimum sample", () => {
    expect(
      medianDaysListed(history(MIN_DAYS_LISTED_SAMPLE - 1), ACME),
    ).toBeNull();
  });

  it("is null for an employer with no postings", () => {
    expect(medianDaysListed(history(12), () => false)).toBeNull();
  });
});

describe("listedAtSourceStart", () => {
  it("returns the first read for a posting already up then", () => {
    expect(listedAtSourceStart(history(1), "acme:onboarded")).toBe(day(0));
  });

  it("is null for postings that appeared later or are unknown", () => {
    expect(listedAtSourceStart(history(1), "acme:open")).toBeNull();
    expect(listedAtSourceStart(history(1), "missing")).toBeNull();
  });
});

describe("buffaloDaysSince", () => {
  it("counts Buffalo calendar days, not 24-hour spans", () => {
    // 11 pm Buffalo on Sept 30 is already Oct 1 in UTC.
    expect(buffaloDaysSince("2026-10-01T03:00:00.000Z", "2026-10-02")).toBe(2);
    expect(buffaloDaysSince("2026-10-02T14:00:00.000Z", "2026-10-02")).toBe(0);
    expect(buffaloDaysSince("2026-10-05T14:00:00.000Z", "2026-10-02")).toBe(0);
  });
});
