import { describe, expect, it } from "vitest";

import { diffEvents } from "./events";
import { diffJobs } from "./jobs";
import { computeDataChanges } from "./snapshotChanges";

import {
  EventSourceRecordSchema,
  type EventSourceRecord,
} from "@/events/schema";
import type { PublishedJob } from "@/jobs/publishedSnapshot";

function event(overrides: Partial<EventSourceRecord>): EventSourceRecord {
  return EventSourceRecordSchema.parse({
    id: "founder-night-2026-10-06",
    name: "Founder Night",
    eventFamily: "Startup",
    type: "Meetup",
    status: "upcoming",
    dateOrCadence: "2026-10-06 6:00 PM to 8:00 PM",
    host: "TechBuffalo",
    venue: "Seneca One, Buffalo",
    audience: "Founders",
    sourceUrl: "https://luma.com/founder-night",
    imagePath: null,
    imageAlt: null,
    imageSourceUrl: null,
    startDate: "2026-10-06",
    isRecurring: false,
    feedId: "luma-techbuffalo",
    ...overrides,
  });
}

function job(overrides: Partial<PublishedJob>): PublishedJob {
  const base = {
    id: "m-and-t:1",
    sourceId: "m-and-t",
    title: "Analyst",
    employer: "M&T Bank",
    applicationUrl: "https://mtb.wd5.myworkdayjobs.com/job/1",
    compensation: null,
    freshness: "current",
    deadline: null,
    facts: { deadline: null },
    checkedAt: "2026-09-23T00:00:00.000Z",
    evidenceBasis: "checked-at-source",
  };
  // SAFETY: change detection reads only the fields set above.
  return { ...base, ...overrides } as PublishedJob;
}

const pay = (min: number) => ({
  original: `$${min}/hour`,
  currency: "USD",
  min,
  max: null,
  period: "hour" as const,
  provenance: "disclosed" as const,
  annualMin: null,
  annualMax: null,
  annualization: "not_available" as const,
});

describe("event changes", () => {
  it("re-pairs a feed event whose dated id moved with its date", () => {
    const changes = diffEvents(
      [event({})],
      [
        event({
          id: "founder-night-2026-10-13",
          startDate: "2026-10-13",
          dateOrCadence: "2026-10-13 6:00 PM to 8:00 PM",
        }),
      ],
      "2026-09-25",
    );
    expect(changes.added).toEqual([]);
    expect(changes.removed).toEqual([]);
    expect(changes.changed).toHaveLength(1);
    expect(changes.changed[0]).toMatchObject({
      previousId: "founder-night-2026-10-06",
      event: { id: "founder-night-2026-10-13" },
      kinds: ["moved"],
    });
  });

  it("names venue changes, cancellations, and other status changes", () => {
    const changes = diffEvents(
      [
        event({ id: "a", sourceUrl: "https://luma.com/a" }),
        event({ id: "b", sourceUrl: "https://luma.com/b" }),
        event({ id: "c", sourceUrl: "https://luma.com/c" }),
      ],
      [
        event({ id: "a", sourceUrl: "https://luma.com/a", venue: "Online" }),
        event({
          id: "b",
          sourceUrl: "https://luma.com/b",
          status: "Cancelled",
        }),
        event({ id: "c", sourceUrl: "https://luma.com/c", status: "past" }),
      ],
      "2026-09-25",
    );
    expect(changes.changed.map((change) => change.kinds)).toEqual([
      ["venue-changed"],
      ["cancelled"],
      ["status-changed"],
    ]);
  });

  it("tells an event that ended from one withdrawn before its date", () => {
    const changes = diffEvents(
      [
        event({
          id: "old",
          sourceUrl: "https://luma.com/old",
          startDate: "2026-09-20",
        }),
        event({ id: "soon", sourceUrl: "https://luma.com/soon" }),
        event({
          id: "series",
          sourceUrl: "https://luma.com/series",
          startDate: null,
        }),
      ],
      [],
      "2026-09-25",
    );
    expect(
      changes.removed.map(({ event: removed, reason }) => [removed.id, reason]),
    ).toEqual([
      ["old", "ended"],
      ["soon", "withdrawn"],
      ["series", "withdrawn"],
    ]);
  });
});

describe("job changes", () => {
  it("reports pay, closing, and reopening by freshness", () => {
    const changes = diffJobs(
      [
        job({ id: "a" }),
        job({ id: "b" }),
        job({ id: "c", freshness: "expired" }),
      ],
      [
        job({ id: "a", compensation: pay(24) }),
        job({ id: "b", freshness: "expired" }),
        job({ id: "c" }),
      ],
    );
    expect(
      changes.changed.map((change) => [change.job.id, change.kinds]),
    ).toEqual([
      ["a", ["pay-changed"]],
      ["b", ["closed"]],
      ["c", ["reopened"]],
    ]);
    expect(changes.changed[0]?.fields[0]).toMatchObject({
      field: "pay",
      before: null,
      after: { min: 24, period: "hour" },
    });
  });

  it("separates a returning listing from a new one", () => {
    const changes = diffJobs(
      [],
      [job({ id: "new" }), job({ id: "back" })],
      new Set(["back"]),
    );
    expect(changes.added.map((added) => added.id)).toEqual(["new"]);
    expect(changes.reopened.map((reopened) => reopened.id)).toEqual(["back"]);
  });

  it("carries the refresh's removal reason and the last confirmation", () => {
    const changes = diffJobs(
      [job({ id: "closed" }), job({ id: "unreported" })],
      [],
      new Set(),
      new Map([["closed", "absent-from-authoritative-source"]]),
    );
    expect(changes.removed).toEqual([
      {
        job: expect.objectContaining({ id: "closed" }),
        reason: "absent-from-authoritative-source",
        lastCheckedAt: "2026-09-23T00:00:00.000Z",
      },
      {
        job: expect.objectContaining({ id: "unreported" }),
        reason: null,
        lastCheckedAt: "2026-09-23T00:00:00.000Z",
      },
    ]);
  });
});

describe("computeDataChanges", () => {
  const MON = "2026-09-21T12:00:00.000Z";
  const TUE = "2026-09-22T12:00:00.000Z";

  it("emits saved-event alerts keyed by the id people saved", () => {
    const { changes } = computeDataChanges({
      jobs: {
        before: { generatedAt: MON, records: [] },
        after: { generatedAt: TUE, records: [] },
      },
      events: {
        before: {
          generatedAt: MON,
          records: [
            event({}),
            event({ id: "gone", sourceUrl: "https://luma.com/gone" }),
            event({ id: "renamed", sourceUrl: "https://luma.com/renamed" }),
          ],
        },
        after: {
          generatedAt: TUE,
          records: [
            event({
              id: "founder-night-2026-10-13",
              startDate: "2026-10-13",
              dateOrCadence: "2026-10-13 6:00 PM to 8:00 PM",
              venue: "43North",
            }),
            event({
              id: "renamed",
              sourceUrl: "https://luma.com/renamed",
              status: "past",
            }),
          ],
        },
      },
      ledger: { updatedAt: MON, jobs: {}, events: {}, liveness: {} },
    });
    expect(changes.savedEventAlerts).toEqual([
      {
        kinds: ["moved", "venue-changed"],
        savedItemId: "event:founder-night-2026-10-06",
        currentEventId: "founder-night-2026-10-13",
        name: "Founder Night",
        before: {
          dateOrCadence: "2026-10-06 6:00 PM to 8:00 PM",
          venue: "Seneca One, Buffalo",
          status: "upcoming",
        },
        after: {
          dateOrCadence: "2026-10-13 6:00 PM to 8:00 PM",
          venue: "43North",
          status: "upcoming",
        },
        sourceUrl: "https://luma.com/founder-night",
      },
      {
        kinds: ["withdrawn"],
        savedItemId: "event:gone",
        currentEventId: null,
        name: "Founder Night",
        before: {
          dateOrCadence: "2026-10-06 6:00 PM to 8:00 PM",
          venue: "Seneca One, Buffalo",
          status: "upcoming",
        },
        after: null,
        sourceUrl: "https://luma.com/gone",
      },
    ]);
  });

  it("advances the ledger with snapshot times and flags reopened jobs", () => {
    const { changes, ledger } = computeDataChanges({
      jobs: {
        before: { generatedAt: MON, records: [job({ id: "stay" })] },
        after: {
          generatedAt: TUE,
          records: [
            job({ id: "stay" }),
            job({ id: "back" }),
            job({ id: "new" }),
          ],
        },
      },
      events: {
        before: { generatedAt: MON, records: [event({})] },
        after: { generatedAt: MON, records: [event({})] },
      },
      ledger: {
        updatedAt: MON,
        jobs: {
          stay: { firstSeenAt: MON, removedAt: null },
          back: { firstSeenAt: "2026-09-01T00:00:00.000Z", removedAt: MON },
        },
        events: {},
        liveness: {
          stay: { strikes: 1, lastStrikeAt: MON, evidence: "http-404" },
        },
      },
    });
    expect(changes.jobs.added.map((added) => added.id)).toEqual(["new"]);
    expect(changes.jobs.reopened.map((reopened) => reopened.id)).toEqual([
      "back",
    ]);
    expect(ledger.updatedAt).toBe(TUE);
    expect(ledger.jobs).toEqual({
      back: { firstSeenAt: "2026-09-01T00:00:00.000Z", removedAt: null },
      new: { firstSeenAt: TUE, removedAt: null },
      stay: { firstSeenAt: MON, removedAt: null },
    });
    // The jobs refresh owns liveness strikes; the ledger carries them as is.
    expect(ledger.liveness).toEqual({
      stay: { strikes: 1, lastStrikeAt: MON, evidence: "http-404" },
    });
  });
});
