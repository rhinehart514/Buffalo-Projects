// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";

import {
  adoptEventRecords,
  BUNDLED_EVENT_RECORDS,
  resetEventRecordsForTests,
} from "./liveRecords";
import { eventIndexPage, eventPublicPages } from "./publicPages";
import { eventContextFromSource } from "./readContext";

afterEach(resetEventRecordsForTests);

describe("captured event reads", () => {
  it("keeps descriptors and provenance on the supplied version after live records advance", async () => {
    const record = {
      ...BUNDLED_EVENT_RECORDS.records[0]!,
      id: "captured-event",
      status: "upcoming",
      startDate: "2030-01-02",
      dateOrCadence: "2030-01-02 6:00 PM to 9:00 PM",
      isRecurring: false,
    };
    const firstSeen = {
      [record.id]: { firstSeenAt: "2029-12-31T12:00:00.000Z" },
    };
    const source = {
      version: "captured-context",
      generatedAt: "2030-01-01T12:00:00.000Z",
      records: [record],
      firstSeen,
    };
    const captured = eventContextFromSource("2030-01-01", source);
    adoptEventRecords({
      version: "newer-live",
      generatedAt: "2030-01-02T12:00:00.000Z",
      records: [],
    });
    expect(captured.records).toBe(source.records);
    expect(captured.firstSeen).toBe(firstSeen);
    expect(captured.events.map((event) => event.id)).toEqual([record.id]);
    expect(eventIndexPage(captured).lastModified).toBe(source.generatedAt);
    expect(await eventPublicPages(captured)).toContainEqual(
      expect.objectContaining({
        path: `/events/${record.id}`,
        lastModified: firstSeen[record.id]!.firstSeenAt,
      }),
    );
  });

  it("can explicitly project bundled records without synchronizing live state", () => {
    const context = eventContextFromSource("2026-10-23", BUNDLED_EVENT_RECORDS);
    expect(context.version).toBe("bundled");
    expect(context.records).toBe(BUNDLED_EVENT_RECORDS.records);
    expect(context.snapshot.generatedAt).toBe(
      BUNDLED_EVENT_RECORDS.generatedAt,
    );
  });
});
