import { describe, expect, it } from "vitest";

import {
  filterPublicMapFieldItems,
  narrowFieldItemToOpenings,
  projectPublicMapFieldItem,
} from "./projections";
import type { PublicMapFieldItem, PublicMapItem } from "./types";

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

describe("filterPublicMapFieldItems", () => {
  it("finds an event by words its row shows and words only its summary has", () => {
    const event: PublicMapItem = {
      id: "event:lego",
      kind: "event",
      title: "Lego Club",
      organization: "Hosted by Crane Library",
      summary: "Children's program. For families.",
      locationLabel: "Crane Branch",
      facts: ["2026-12-28 4:00 PM", "Crane Branch"],
      sourceName: "Crane Library",
      sourceUrl: null,
      detailPath: "/events/lego",
      image: null,
      markerImage: null,
      date: "2026-12-28",
      freshnessLabel: "Host-published event",
      geometry: null,
    };
    const field = [projectPublicMapFieldItem(event)];
    const found = (query: string) =>
      filterPublicMapFieldItems(field, { query, layers: ["event"] }).length;

    expect(field[0]!.searchText).not.toContain("lego");
    expect(found("lego families")).toBe(1);
    expect(found("crane 2026")).toBe(1);
    expect(found("lego robots")).toBe(0);
  });
});
