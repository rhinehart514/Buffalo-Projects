import { describe, expect, it } from "vitest";

import {
  past,
  presenceCalendar,
  presenceInputSchema,
  type PresenceMark,
  upcoming,
} from "./model";

function mark(overrides: Partial<PresenceMark> = {}): PresenceMark {
  return {
    uid: "u1",
    eventId: "tuesday-build-night",
    date: "2026-11-10",
    eventName: "Tuesday build night, with friends; bring snacks",
    eventPath: "/events/tuesday-build-night",
    host: "Buffalo Projects",
    venue: "469 Franklin St, Buffalo",
    projectRepo: "me/rodentradar",
    projectTitle: "RodentRadar",
    projectUrl: "https://rodentradar.com",
    visible: true,
    createdAt: "2026-11-04T00:00:00Z",
    updatedAt: "2026-11-04T00:00:00Z",
    ...overrides,
  };
}

describe("presenceInputSchema", () => {
  it("defaults to hidden and bringing nothing: showing a name is opt-in", () => {
    expect(
      presenceInputSchema.parse({ eventId: "e1", date: "2026-11-10" }),
    ).toEqual({
      eventId: "e1",
      date: "2026-11-10",
      projectRepo: null,
      visible: false,
    });
  });

  it("refuses a date that is not a calendar day", () => {
    expect(
      presenceInputSchema.safeParse({ eventId: "e1", date: "Nov 10" }).success,
    ).toBe(false);
  });
});

describe("upcoming and past", () => {
  const marks = [
    mark({ date: "2026-11-01" }),
    mark({ date: "2026-11-20" }),
    mark({ date: "2026-11-04" }),
  ];

  it("keeps tonight upcoming, soonest first", () => {
    expect(upcoming(marks, "2026-11-04").map((m) => m.date)).toEqual([
      "2026-11-04",
      "2026-11-20",
    ]);
  });

  it("lists past nights newest first", () => {
    expect(past(marks, "2026-11-04").map((m) => m.date)).toEqual([
      "2026-11-01",
    ]);
  });
});

describe("presenceCalendar", () => {
  it("writes one all-day event per night, escaped and folded", () => {
    const ics = presenceCalendar(
      [mark()],
      "https://buffaloprojects.com",
      new Date("2026-11-04T15:00:00.000Z"),
    );
    expect(ics).toContain("DTSTART;VALUE=DATE:20261110");
    expect(ics).toContain("DTEND;VALUE=DATE:20261111");
    expect(ics).toContain(
      "SUMMARY:Tuesday build night\\, with friends\\; bring",
    );
    expect(ics).toContain("DTSTAMP:20261104T150000Z");
    expect(ics).toContain(
      "UID:tuesday-build-night~2026-11-10@buffaloprojects.com",
    );
    expect(ics).not.toContain("u1~");
    for (const line of ics.split("\r\n")) {
      expect(line.length).toBeLessThanOrEqual(75);
    }
  });
});
