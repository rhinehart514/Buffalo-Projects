import { describe, expect, it } from "vitest";

import { validateBuffaloModuleManifest } from "@buffalo/module-contracts";

import type { EventSourceRecord } from "@/data/buffalo-events";

import { normalizeEventRecord } from "./pipeline";
import { EVENTS_MODULE_MANIFEST } from "./module";

function event(
  id: string,
  overrides: Partial<EventSourceRecord> = {},
): EventSourceRecord {
  return {
    id,
    name: "Company Presentation Forum",
    eventFamily: "WNY Venture Association",
    type: "forum",
    status: "active",
    dateOrCadence: "2026-09-16; 2026-10-21",
    host: "WNY Venture Association",
    venue: "Buffalo, NY",
    audience: "founders and investors",
    sourceUrl: "https://www.wnyventureassociation.org/events?utm_source=map",
    imagePath: null,
    imageAlt: null,
    imageSourceUrl: null,
    startDate: "2026-09-16",
    isRecurring: true,
    ...overrides,
  };
}

describe("Events module manifest", () => {
  it("is a valid, intentionally small contract for the current boundary", () => {
    expect(validateBuffaloModuleManifest(EVENTS_MODULE_MANIFEST)).toEqual([]);
    expect(EVENTS_MODULE_MANIFEST.records.map(({ id }) => id)).toEqual([
      "events.event",
    ]);
    expect(EVENTS_MODULE_MANIFEST.sources.map(({ id }) => id)).toEqual([
      "events.curated-source",
    ]);
    expect(EVENTS_MODULE_MANIFEST.sources[0]?.supportsRecords).toEqual([
      "events.event",
    ]);
    expect(EVENTS_MODULE_MANIFEST.policies.map(({ id }) => id)).toEqual([
      "events.publication-policy",
    ]);

    // Events has no module-owned change detector, watch, or consequential
    // Action yet. Snapshot validation is its publication evaluation.
    expect(EVENTS_MODULE_MANIFEST.changes).toEqual([]);
    expect(EVENTS_MODULE_MANIFEST.capabilities.map(({ id }) => id)).toEqual([
      "events.find",
    ]);
    expect("actions" in EVENTS_MODULE_MANIFEST).toBe(false);
    expect(EVENTS_MODULE_MANIFEST.renderers.map(({ id }) => id)).toEqual([
      "events.event-object-renderer",
    ]);
    expect("watches" in EVENTS_MODULE_MANIFEST).toBe(false);
  });

  it("keeps curated source, occurrence, series, and source continuation semantics", () => {
    const normalized = normalizeEventRecord(
      event("wnyva-forum-20260916"),
      "2026-08-26T12:00:00.000Z",
    );

    expect(normalized).toMatchObject({
      id: "wnyva-forum-20260916",
      sourceUrl: "https://www.wnyventureassociation.org/events?utm_source=map",
      occurrenceDates: ["2026-09-16", "2026-10-21"],
      seriesId: "wnyva-company-presentation-forum",
      source: {
        canonicalUrl: "https://wnyventureassociation.org/events",
      },
    });
    expect(EVENTS_MODULE_MANIFEST.sources[0]?.authority).toBe("source_owner");
  });
});
