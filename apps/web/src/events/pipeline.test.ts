import { describe, expect, it } from "vitest";

import type { EventSourceRecord } from "@/data/buffalo-events";

import {
  assertValidPublishedEventsSnapshot,
  buildPublishedEventsSnapshot,
  normalizeEventRecord,
  validatePublishedEventsSnapshot,
} from "./pipeline";

function event(
  id: string,
  overrides: Partial<EventSourceRecord> = {},
): EventSourceRecord {
  return {
    id,
    name: "TechBuffalo Meetup",
    eventFamily: "TechBuffalo Meetup",
    type: "meetup",
    status: "active",
    dateOrCadence: "2026-09-10 5:30 PM to 7:00 PM; 2026-10-08",
    host: "TechBuffalo",
    venue: "TechBuffalo, Buffalo, NY",
    audience: "people working in technology",
    sourceUrl: "https://www.techbuffalo.org/events?utm_source=directory",
    imagePath: null,
    imageAlt: null,
    imageSourceUrl: null,
    startDate: "2026-09-10",
    isRecurring: true,
    ...overrides,
  };
}

describe("events publication pipeline", () => {
  it("attaches stable source, organization, place, and occurrence identities", () => {
    const normalized = normalizeEventRecord(
      event("techbuffalo-meetup"),
      "2026-08-26T12:00:00.000Z",
    );

    expect(normalized).toMatchObject({
      id: "techbuffalo-meetup",
      checkedAt: "2026-08-26T12:00:00.000Z",
      occurrenceDates: ["2026-09-10", "2026-10-08"],
      organization: { name: "TechBuffalo" },
      place: { label: "TechBuffalo, Buffalo, NY" },
      source: {
        ownerName: "TechBuffalo",
        canonicalUrl: "https://techbuffalo.org/events",
      },
    });
    expect(normalized.organization.id).toMatch(/^organization:/);
    expect(normalized.place?.id).toMatch(/^place:/);
    expect(normalized.source.id).toMatch(/^source:/);
  });

  it("publishes only actionable sourced events and reports health per official source", () => {
    const snapshot = buildPublishedEventsSnapshot(
      [
        event("future"),
        event("past", {
          status: "past",
          dateOrCadence: "2026-07-01",
          startDate: "2026-07-01",
          isRecurring: false,
        }),
        event("unsafe", { sourceUrl: "javascript:alert(1)" }),
      ],
      {
        generatedAt: "2026-08-26T12:00:00.000Z",
        today: "2026-08-26",
      },
    );

    expect(snapshot.events.map((entry) => entry.id)).toEqual(["future"]);
    expect(snapshot.coverage).toMatchObject({
      inputRecordCount: 3,
      publishedEventCount: 1,
      quarantinedRecordCount: 1,
      inactiveRecordCount: 1,
      sourceCount: 1,
      healthySourceCount: 1,
      partialSourceCount: 0,
      failedSourceCount: 0,
      organizationCount: 1,
      placeCount: 1,
    });
    expect(snapshot.sourceRuns).toEqual([
      expect.objectContaining({
        organization: "TechBuffalo",
        collector: "curated-event-records",
        status: "healthy",
        observed: 2,
        published: 1,
        reason: "1 inactive record omitted",
      }),
    ]);
  });

  it("isolates partial health to the source that supplied an invalid row", () => {
    const snapshot = buildPublishedEventsSnapshot(
      [
        event("techbuffalo-valid"),
        event("", { name: "Missing stable id" }),
        event("other-valid", {
          host: "Other Host",
          sourceUrl: "https://other.example/events",
        }),
      ],
      {
        generatedAt: "2026-08-26T12:00:00.000Z",
        today: "2026-08-26",
      },
    );

    expect(snapshot.coverage).toMatchObject({
      sourceCount: 2,
      healthySourceCount: 1,
      partialSourceCount: 1,
      failedSourceCount: 0,
      quarantinedRecordCount: 1,
    });
    expect(snapshot.sourceRuns).toEqual([
      expect.objectContaining({
        organization: "Other Host",
        status: "healthy",
        observed: 1,
        published: 1,
        reason: null,
      }),
      expect.objectContaining({
        organization: "TechBuffalo",
        status: "partial",
        observed: 2,
        published: 1,
        reason: "1 invalid source record quarantined",
      }),
    ]);
  });

  it("uses the shared registry to keep source health together across host aliases", () => {
    const snapshot = buildPublishedEventsSnapshot(
      [
        event("one", {
          host: "UB Hacking",
          sourceUrl: "https://ubhacking.example/events",
        }),
        event("two", {
          host: "UBHacking",
          sourceUrl: "https://ubhacking.example/events",
        }),
      ],
      {
        generatedAt: "2026-08-26T12:00:00.000Z",
        today: "2026-08-26",
      },
    );

    expect(snapshot.coverage).toMatchObject({
      sourceCount: 1,
      organizationCount: 1,
      healthySourceCount: 1,
    });
    expect(snapshot.sourceRuns).toEqual([
      expect.objectContaining({
        organization: "UB Hacking",
        observed: 2,
        published: 2,
      }),
    ]);
  });

  it("rejects snapshots whose coverage or source ledger drifts from the events", () => {
    const snapshot = buildPublishedEventsSnapshot([event("one")], {
      generatedAt: "2026-08-26T12:00:00.000Z",
      today: "2026-08-26",
    });

    expect(validatePublishedEventsSnapshot(snapshot)).toEqual([]);
    expect(
      validatePublishedEventsSnapshot({
        ...snapshot,
        coverage: { ...snapshot.coverage, sourceCount: 99 },
      }),
    ).toContain("coverage source counts do not match source runs");
    expect(
      validatePublishedEventsSnapshot({ ...snapshot, sourceRuns: [] }),
    ).toContain("1 published event does not have a source run");
    expect(
      validatePublishedEventsSnapshot({
        ...snapshot,
        sourceRuns: snapshot.sourceRuns.map((run) => ({
          ...run,
          attemptedAt: "not-a-date",
        })),
      }),
    ).toContain(
      `${snapshot.sourceRuns[0]!.sourceId} attemptedAt is not a valid timestamp`,
    );
    expect(() =>
      assertValidPublishedEventsSnapshot({
        ...snapshot,
        coverage: { ...snapshot.coverage, publishedEventCount: 99 },
      }),
    ).toThrow("Invalid events snapshot");
  });
});
