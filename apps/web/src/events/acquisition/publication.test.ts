import { describe, expect, it } from "vitest";

import { parseEventSource } from "./collect";
import { eventCollectorConfigSchema } from "./contracts";

import {
  buildPublishedEventsSnapshot,
  validatePublishedEventsSnapshot,
} from "../pipeline";

const config = eventCollectorConfigSchema.parse({
  id: "fixture",
  organization: "Fixture organizer",
  url: "https://example.org/feed",
  format: "buffalo-events-v1",
  enabled: true,
  approvedMetadataUse: true,
});
const observedAt = "2026-10-13T12:00:00.000Z";
function feed(status: string) {
  return JSON.stringify({
    version: "buffalo-events-v1",
    complete: true,
    events: [
      {
        id: "physical-build",
        name: "Build a prototype",
        url: "https://example.org/event",
        dates: ["2026-10-20"],
        organizer: "Fixture organizer",
        venue: "Fixture workshop",
        status,
      },
    ],
  });
}

describe("collected Events in the existing publication pipeline", () => {
  it("keeps the actual observation timestamp and source-owned series", () => {
    const result = parseEventSource(config, feed("scheduled"), observedAt);
    const snapshot = buildPublishedEventsSnapshot(
      result.events.map((event) => event.record),
      {
        generatedAt: "2026-09-02T12:00:00.000Z",
        today: "2026-10-13",
      },
    );
    expect(snapshot.events).toHaveLength(1);
    expect(snapshot.events[0]?.checkedAt).toBe(observedAt);
    expect(snapshot.events[0]?.seriesId).toBe(
      result.events[0]?.record.sourceSeriesId,
    );
    expect(snapshot.sourceRuns[0]?.lastSuccessfulAt).toBe(observedAt);
    expect(validatePublishedEventsSnapshot(snapshot)).toEqual([]);
  });
  it.each(["cancelled", "postponed"])(
    "excludes explicit %s records from Map, web and MCP publication",
    (status) => {
      const result = parseEventSource(config, feed(status), observedAt);
      const snapshot = buildPublishedEventsSnapshot(
        result.events.map((event) => event.record),
        { generatedAt: observedAt, today: "2026-10-13" },
      );
      expect(snapshot.events).toEqual([]);
      expect(snapshot.coverage.inactiveRecordCount).toBe(1);
      expect(validatePublishedEventsSnapshot(snapshot)).toEqual([]);
    },
  );
});
