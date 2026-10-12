import { describe, expect, it } from "vitest";

import {
  OPENING_NIGHT,
  openingNightCountdown,
  openingNightPhase,
  openingNightWhen,
} from "../openingNight";
import { buildOpeningNightCalendar } from "../openingNightCalendar";

import { getPublicMapFieldProjection } from "@/map/data";
import { getPublicEvents } from "@/events/publicIndex";

const at = (iso: string) => Date.parse(iso);

describe("openingNightPhase", () => {
  it("counts down to the night, then opens, then ends", () => {
    expect(openingNightPhase(at("2026-10-06T12:00:00-04:00"))).toBe("ahead");
    expect(openingNightPhase(at("2026-10-13T09:00:00-04:00"))).toBe("today");
    expect(openingNightPhase(at("2026-10-13T18:00:00-04:00"))).toBe("open");
    expect(openingNightPhase(at("2026-10-13T21:00:00-04:00"))).toBeNull();
  });

  it("speaks in days until the day itself", () => {
    expect(
      openingNightCountdown("ahead", at("2026-10-06T23:30:00-04:00")),
    ).toBe("In 7 days");
    expect(
      openingNightCountdown("ahead", at("2026-10-12T08:00:00-04:00")),
    ).toBe("Tomorrow");
    expect(openingNightCountdown("today")).toBe("Tonight");
    expect(openingNightCountdown("open")).toBe("Happening now");
    expect(openingNightWhen).toBe("Tue, Oct 13 · 6–9 pm");
  });
});

describe("buildOpeningNightCalendar", () => {
  it("is one dated event, not the weekly series", () => {
    const ics = buildOpeningNightCalendar();
    expect(ics).toContain("DTSTART;TZID=America/New_York:20261013T180000\r\n");
    expect(ics).toContain("DTEND;TZID=America/New_York:20261013T210000\r\n");
    expect(ics).toContain("SUMMARY:Buffalo Projects Opening Night\r\n");
    expect(ics).not.toContain("RRULE:FREQ=WEEKLY");
  });
});

describe("the opening as a published event", () => {
  it("reads from the curated events directory", () => {
    const event = getPublicEvents("2026-10-06").find(
      (candidate) => candidate.id === OPENING_NIGHT.eventId,
    );
    expect(event).toMatchObject({
      name: "Buffalo Projects Opening Night",
      organization: { name: "Buffalo Projects" },
    });
  });

  it("lands on the Map at 469 Franklin Street", () => {
    const item = getPublicMapFieldProjection(
      "2026-10-06",
      "2026-10-06T16:00:00Z",
    ).data.items.find((candidate) => candidate.id === OPENING_NIGHT.mapItemId);
    expect(item?.geometry).toMatchObject({
      precision: "address",
      label: "469 Franklin Street",
    });
    expect(item?.eventTiming).toEqual({
      startDate: "2026-10-13",
      endDate: "2026-10-13",
      startMinutes: 1080,
      endMinutes: 1260,
    });
  });
});
