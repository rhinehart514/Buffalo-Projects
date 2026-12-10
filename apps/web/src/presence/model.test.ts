import { describe, expect, it } from "vitest";

import {
  past,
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
  it("defaults to bringing nothing", () => {
    expect(
      presenceInputSchema.parse({ eventId: "e1", date: "2026-11-10" }),
    ).toEqual({
      eventId: "e1",
      date: "2026-11-10",
      projectRepo: null,
    });
  });

  it("still accepts an older client's retired visible flag", () => {
    expect(
      presenceInputSchema.safeParse({
        eventId: "e1",
        date: "2026-11-10",
        visible: true,
      }).success,
    ).toBe(true);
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
