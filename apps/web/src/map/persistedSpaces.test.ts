import { describe, expect, it } from "vitest";

import { buildPublicMapItems } from "./publicMap";

describe("persisted Space map linkage", () => {
  it("links a published Space only through an Event's exact Place id", () => {
    const records = buildPublicMapItems({
      jobs: [],
      events: [
        {
          id: "event:work-night",
          name: "Work night",
          host: "Independent host",
          organizationId: "organization:host",
          venue: "River Room",
          placeId: "place:river-room",
          audience: "builders",
          type: "working session",
          dateOrCadence: "Sep 10",
          startDate: "2026-09-10",
          timing: null,
          isRecurring: false,
          sourceId: "source:event",
          sourceUrl: "https://events.example/work-night",
          checkedAt: "2026-09-02T00:00:00.000Z",
          detailPath: "/events/work-night",
          imagePath: null,
          imageAlt: null,
          imageSourceUrl: null,
        },
      ],
      spacesByPlaceId: new Map([
        [
          "place:river-room",
          {
            slug: "river-room",
            name: "River Room",
            status: "active",
            statusLabel: "Active Space",
            href: "/spaces/river-room",
          },
        ],
      ]),
    });

    expect(records[0]?.space).toEqual({
      slug: "river-room",
      name: "River Room",
      status: "active",
      statusLabel: "Active Space",
      href: "/spaces/river-room",
    });
  });
});
