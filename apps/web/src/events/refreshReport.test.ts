import { describe, expect, it } from "vitest";

import { EventsRefreshReportSchema } from "./refreshReport";

describe("Events refresh report reader", () => {
  it("accepts historical reports and strips producer-only fields at every level", () => {
    const run = {
      feedId: "feed",
      organization: "Host",
      status: "retained",
      observed: 2,
      published: 3,
      rejected: [],
      reason: "offline",
    };
    expect(
      EventsRefreshReportSchema.parse({
        generatedAt: "historical timestamp",
        mode: "dry-run",
        feedRuns: [{ ...run, attemptedAt: "then", past: 1 }],
      }),
    ).toEqual({ generatedAt: "historical timestamp", feedRuns: [run] });
    const check = {
      id: "event",
      name: "Meetup",
      sourceUrl: "https://example.org",
      flags: [{ kind: "fetch-failed", detail: "offline" }],
      action: "kept",
      heldBack: null,
      checkedAt: null,
    };
    expect(
      EventsRefreshReportSchema.parse({
        generatedAt: "now",
        feedRuns: [],
        curatedChecks: {
          checked: 1,
          flagged: [
            { ...check, startDate: null, outcome: "failed", httpStatus: 503 },
          ],
        },
      }),
    ).toEqual({
      generatedAt: "now",
      feedRuns: [],
      curatedChecks: { flagged: [check] },
    });
  });
});
