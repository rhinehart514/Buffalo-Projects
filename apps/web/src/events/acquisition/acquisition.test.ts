import { describe, expect, it } from "vitest";

import { collectEventSource, parseEventSource } from "./collect";
import {
  collectedEventsArtifactSchema,
  eventCollectorConfigSchema,
} from "./contracts";
import { refreshCollectedEvents } from "./refresh";

const config = eventCollectorConfigSchema.parse({
  id: "fixture-source",
  organization: "Fixture organizer",
  url: "https://example.org/events",
  format: "buffalo-events-v1",
  enabled: true,
  approvedMetadataUse: true,
});
const now = "2026-10-13T12:00:00.000Z";
const later = "2026-10-14T12:00:00.000Z";
const empty = collectedEventsArtifactSchema.parse({
  schemaVersion: 1,
  generatedAt: null,
  observations: [],
  sourceRuns: [],
  changes: [],
});
const item = {
  id: "fixture-event",
  name: "Build night",
  url: "https://example.org/build",
  dates: ["2026-10-20"],
  organizer: "Fixture organizer",
  venue: "Fixture workshop",
  status: "scheduled",
};
function feed(events = [item], complete = true) {
  return JSON.stringify({ version: "buffalo-events-v1", complete, events });
}

describe("source-backed Event acquisition", () => {
  it("normalizes dated partner metadata and retains source observation time", () => {
    const result = parseEventSource(config, feed(), now);
    expect(result.events[0]?.record).toMatchObject({
      sourceObservedAt: now,
      dateOrCadence: "2026-10-20",
      host: "Fixture organizer",
    });
    expect(result.complete).toBe(true);
  });
  it("records meaningful changes but not a daily timestamp-only update", () => {
    const first = refreshCollectedEvents(
      empty,
      [parseEventSource(config, feed(), now)],
      now,
    );
    const second = refreshCollectedEvents(
      first,
      [parseEventSource(config, feed(), later)],
      later,
    );
    expect(second.changes.map((change) => change.kind)).toEqual(["appeared"]);
    expect(second.observations[0]?.firstSeenAt).toBe(now);
    expect(second.observations[0]?.lastSeenAt).toBe(later);
    const updated = refreshCollectedEvents(
      second,
      [
        parseEventSource(
          config,
          feed([{ ...item, venue: "New venue" }]),
          later,
        ),
      ],
      later,
    );
    expect(updated.changes.at(-1)?.kind).toBe("updated");
  });
  it("keeps a source failure from deleting or refreshing existing evidence", () => {
    const first = refreshCollectedEvents(
      empty,
      [parseEventSource(config, feed(), now)],
      now,
    );
    const failed = refreshCollectedEvents(
      first,
      [
        {
          config,
          observedAt: later,
          complete: false,
          events: [],
          errors: ["timeout"],
        },
      ],
      later,
    );
    expect(failed.observations).toEqual(first.observations);
    expect(failed.sourceRuns[0]).toMatchObject({
      status: "retained",
      lastSuccessfulAt: now,
    });
  });
  it("requires an explicit complete inventory before recording removals", () => {
    const first = refreshCollectedEvents(
      empty,
      [parseEventSource(config, feed(), now)],
      now,
    );
    const denied = refreshCollectedEvents(
      first,
      [parseEventSource(config, feed([]), later)],
      later,
    );
    expect(denied.observations).toHaveLength(1);
    const approved = { ...config, allowEmptyComplete: true };
    const removed = refreshCollectedEvents(
      first,
      [parseEventSource(approved, feed([]), later)],
      later,
    );
    expect(removed.observations).toHaveLength(0);
    expect(removed.changes.at(-1)?.kind).toBe("left-source");
  });
  it("records explicit cancellation without interpreting absence as cancellation", () => {
    const first = refreshCollectedEvents(
      empty,
      [parseEventSource(config, feed(), now)],
      now,
    );
    const cancelled = refreshCollectedEvents(
      first,
      [
        parseEventSource(
          config,
          feed([{ ...item, status: "cancelled" }]),
          later,
        ),
      ],
      later,
    );
    expect(cancelled.changes.at(-1)?.kind).toBe("cancelled");
    expect(cancelled.observations[0]?.record.status).toBe("cancelled");
  });
  it("extracts JSON-LD through bounded graph containers without executing scripts", () => {
    const node = {
      "@type": "Event",
      "@id": "https://example.org/build",
      name: "Build night",
      startDate: "2026-10-21T01:00:00Z",
      location: { name: "Workshop" },
      organizer: { name: "Organizer" },
    };
    const html = `<script type="application/ld+json">${JSON.stringify({ "@graph": [node] })}</script><script>throw new Error('must not execute')</script>`;
    const result = parseEventSource(
      { ...config, format: "json-ld" },
      html,
      now,
    );
    expect(result.events[0]?.record.startDate).toBe("2026-10-20");
    expect(result.complete).toBe(false);
    expect(result.errors).toEqual([]);
  });
  it("rejects timed events with no timezone and empty HTML inventories", () => {
    const node = {
      "@type": "Event",
      name: "Unclear date",
      startDate: "2026-10-20T18:00:00",
    };
    const result = parseEventSource(
      { ...config, format: "json-ld" },
      `<script type='application/ld+json'>${JSON.stringify(node)}</script>`,
      now,
    );
    expect(result.events).toEqual([]);
    expect(result.errors.length).toBeGreaterThan(0);
  });
  it("does not accept unsafe event URLs or duplicate identities as a complete source", () => {
    expect(
      parseEventSource(
        config,
        feed([{ ...item, url: "http://127.0.0.1/private" }]),
        now,
      ).events,
    ).toEqual([]);
    expect(parseEventSource(config, feed([item, item]), now).complete).toBe(
      false,
    );
    expect(() =>
      parseEventSource(config, "x".repeat(2_000_001), now),
    ).toThrow();
  });
  it("bounds fetches and turns HTTP errors into retained-source evidence", async () => {
    const result = await collectEventSource(
      config,
      new Date(now),
      async () => new Response("unavailable", { status: 503 }),
    );
    expect(result.events).toEqual([]);
    expect(result.errors[0]).toContain("503");
    await expect(
      collectEventSource({ ...config, enabled: false }, new Date(now)),
    ).rejects.toThrow("activated");
  });
  it("rejects observations older than the stored source state", () => {
    const first = refreshCollectedEvents(
      empty,
      [parseEventSource(config, feed(), later)],
      later,
    );
    expect(() =>
      refreshCollectedEvents(
        first,
        [parseEventSource(config, feed(), now)],
        now,
      ),
    ).toThrow("older");
  });
});
