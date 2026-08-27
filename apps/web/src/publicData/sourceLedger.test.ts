import { describe, expect, it } from "vitest";

import { validateSourceLedgerRuns, type SourceLedgerRun } from "./sourceLedger";

function run(overrides: Partial<SourceLedgerRun> = {}): SourceLedgerRun {
  return {
    sourceId: "source:techbuffalo-events",
    organization: "TechBuffalo",
    collector: "event-feed",
    status: "healthy",
    attemptedAt: "2026-08-26T12:00:00.000Z",
    lastSuccessfulAt: "2026-08-26T12:00:00.000Z",
    observed: 8,
    published: 7,
    previous: 6,
    reason: null,
    ...overrides,
  };
}

describe("shared source ledger", () => {
  it("accepts healthy, retained, and explicitly not-run source histories", () => {
    expect(
      validateSourceLedgerRuns([
        run(),
        run({
          sourceId: "source:retained-jobs",
          status: "retained",
          observed: 0,
          published: 4,
          previous: 4,
          reason: "collector failed; previous inventory retained",
        }),
        run({
          sourceId: "source:not-run",
          status: "not-run",
          attemptedAt: null,
          observed: 0,
          published: 3,
          previous: 3,
        }),
      ]),
    ).toEqual([]);
  });

  it("rejects duplicate source histories and invalid shared fields", () => {
    const errors = validateSourceLedgerRuns([
      run({ organization: "", observed: -1 }),
      run({ attemptedAt: "not-a-date", published: 1.5 }),
    ]);

    expect(errors).toContain(
      "duplicate source run for source:techbuffalo-events",
    );
    expect(errors).toContain(
      "source:techbuffalo-events does not identify an organization",
    );
    expect(errors).toContain(
      "source:techbuffalo-events observed count is not a non-negative integer",
    );
    expect(errors).toContain(
      "source:techbuffalo-events attemptedAt is not a valid timestamp",
    );
    expect(errors).toContain(
      "source:techbuffalo-events published count is not a non-negative integer",
    );
  });

  it("requires an attempt timestamp for attempted statuses and forbids one for not-run", () => {
    expect(
      validateSourceLedgerRuns([
        run({ attemptedAt: null }),
        run({
          sourceId: "source:not-run",
          status: "not-run",
          attemptedAt: "2026-08-26T12:00:00.000Z",
        }),
      ]),
    ).toEqual([
      "source:techbuffalo-events healthy run requires attemptedAt",
      "source:not-run not-run history cannot have attemptedAt",
    ]);
  });
});
