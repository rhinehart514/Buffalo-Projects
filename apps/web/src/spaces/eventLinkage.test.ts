import { describe, expect, it } from "vitest";

import { normalizeEventRecord } from "@/events/pipeline";

import { getPublicSpaceBySlug } from "./publicIndex";
import {
  eventsAtPublicSpace,
  getPublicSpaceByPlaceId,
  getPublicSpaceForEvent,
} from "./eventLinkage";

describe("Space and Event linkage", () => {
  it("shares the reviewed 469 Place identity with normalized Events", () => {
    const event = normalizeEventRecord(
      {
        id: "469-open-house",
        name: "469 Open House",
        eventFamily: "469 Open House",
        type: "open house",
        status: "active",
        dateOrCadence: "2026-09-24",
        host: "469 Franklin Makerspace",
        venue: "469 Franklin",
        audience: "local builders",
        sourceUrl: "https://example.com/469-open-house",
        imagePath: null,
        imageAlt: null,
        imageSourceUrl: null,
        startDate: "2026-09-24",
        isRecurring: false,
      },
      "2026-09-02T12:00:00.000Z",
    );

    expect(getPublicSpaceForEvent(event)?.slug).toBe("469-franklin");
  });

  it("links Events only through canonical Place identity", () => {
    const space = getPublicSpaceBySlug("469-franklin");
    expect(space).not.toBeNull();
    if (!space) {
      return;
    }

    const linked = {
      id: "event:linked",
      place: space.place,
    };
    const sameLabelButDifferentIdentity = {
      id: "event:unreviewed",
      place: {
        id: "place:source-scoped-observation",
        label: space.place.label,
      },
    };
    const online = { id: "event:online", place: null };

    expect(
      eventsAtPublicSpace(space, [
        sameLabelButDifferentIdentity,
        linked,
        online,
      ]).map(({ id }) => id),
    ).toEqual(["event:linked"]);
    expect(getPublicSpaceForEvent(linked)).toBe(space);
    expect(getPublicSpaceForEvent(sameLabelButDifferentIdentity)).toBeNull();
    expect(getPublicSpaceForEvent(online)).toBeNull();
    expect(getPublicSpaceByPlaceId(space.place.id)).toBe(space);
  });
});
