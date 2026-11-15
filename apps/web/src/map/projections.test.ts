import { describe, expect, it } from "vitest";

import { narrowFieldItemToOpenings } from "./projections";
import type { PublicMapFieldItem } from "./types";

const geometry = {
  coordinates: [-78.87, 42.88] as [number, number],
  precision: "area" as const,
  label: "Buffalo area",
  provider: "curated-area" as const,
  confidence: 0.7,
  verifiedAt: "2026-08-17",
};

function job(overrides: Partial<PublicMapFieldItem> = {}): PublicMapFieldItem {
  return {
    id: "job:1",
    kind: "job",
    title: "City studio",
    organization: "City studio",
    locationLabel: "Buffalo area",
    markerImage: null,
    date: null,
    eventDateLabel: null,
    geometry,
    recordCount: 10,
    searchText: "city studio",
    ...overrides,
  };
}

describe("narrowFieldItemToOpenings", () => {
  it("counts only the openings an answer matched", () => {
    const narrowed = narrowFieldItemToOpenings(
      job({
        mapPlacements: [
          { geometry, count: 6 },
          { geometry, count: 4 },
        ],
      }),
      3,
    );
    expect(narrowed.recordCount).toBe(3);
    expect(narrowed.mapPlacements?.map((placement) => placement.count)).toEqual(
      [3, 3],
    );
  });

  it("leaves the item alone when everything matched, nothing is known, or it is an event", () => {
    const item = job();
    expect(narrowFieldItemToOpenings(item, 10)).toBe(item);
    expect(narrowFieldItemToOpenings(item, 0)).toBe(item);
    const event = job({ kind: "event" });
    expect(narrowFieldItemToOpenings(event, 2)).toBe(event);
  });
});
