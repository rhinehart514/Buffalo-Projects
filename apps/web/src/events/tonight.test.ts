import {
  localWallMinutes as buffaloMinutes,
  shortClockLabel as clockLabel,
} from "@/time/buffaloDate";
import { describe, expect, it } from "vitest";

import { normalizeEventRecord } from "./pipeline";
import type { EventSourceRecord } from "./schema";
import { selectTonight } from "./tonight";

const TODAY = "2026-10-19";

function event(
  id: string,
  dateOrCadence: string,
): ReturnType<typeof normalizeEventRecord> {
  const record: EventSourceRecord = {
    id,
    name: id,
    eventFamily: id,
    type: "meetup",
    status: "upcoming",
    dateOrCadence,
    host: "Buffalo Builders",
    venue: "Buffalo, NY",
    audience: "builders",
    sourceUrl: `https://example.com/${id}`,
    imagePath: null,
    imageAlt: null,
    imageSourceUrl: null,
    startDate: dateOrCadence.slice(0, 10),
    isRecurring: false,
    feedId: null,
  };
  return normalizeEventRecord(record, "2026-10-19T11:00:00.000Z");
}

const ids = (selection: ReturnType<typeof selectTonight>) =>
  selection.kind === "none" ? [] : selection.events.map((entry) => entry.id);

describe("selectTonight", () => {
  const events = [
    event("lunch", "2026-10-19 12:00 PM to 1:00 PM"),
    event("untimed", "2026-10-19"),
    event("late", "2026-10-19 8:00 PM to 10:00 PM"),
    event("early-evening", "2026-10-19 5:30 PM to 7:00 PM"),
    event("tomorrow", "2026-10-20 9:00 AM"),
    event("tomorrow-night", "2026-10-20 6:00 PM"),
  ];

  it("lists today's evening events in start order", () => {
    const selection = selectTonight(events, TODAY, 9 * 60);
    expect(selection).toMatchObject({ kind: "tonight", date: TODAY });
    expect(ids(selection)).toEqual(["early-evening", "late"]);
  });

  it("drops evening events that have ended", () => {
    expect(ids(selectTonight(events, TODAY, 19 * 60 + 30))).toEqual(["late"]);
  });

  it("falls back to the next day with events once tonight is over", () => {
    const selection = selectTonight(events, TODAY, 22 * 60 + 30);
    expect(selection).toMatchObject({ kind: "next", date: "2026-10-20" });
    expect(ids(selection)).toEqual(["tomorrow", "tomorrow-night"]);
  });

  it("counts the rest of today as next when nothing is in the evening", () => {
    const daytime = [event("lunch", "2026-10-19 12:00 PM"), events[4]!];
    const selection = selectTonight(daytime, TODAY, 10 * 60);
    expect(selection).toMatchObject({ kind: "next", date: TODAY });
    expect(ids(selection)).toEqual(["lunch"]);
  });

  it("says so when nothing is upcoming", () => {
    expect(selectTonight([events[0]!], TODAY, 23 * 60)).toEqual({
      kind: "none",
    });
  });
});

describe("clock helpers", () => {
  it("reads Buffalo wall-clock minutes across daylight saving", () => {
    expect(buffaloMinutes(new Date("2026-10-19T22:30:00.000Z"))).toBe(
      18 * 60 + 30,
    );
    expect(buffaloMinutes(new Date("2026-12-01T23:00:00.000Z"))).toBe(18 * 60);
  });

  it("labels times the way the cohort pages do", () => {
    expect(clockLabel(18 * 60)).toBe("6 pm");
    expect(clockLabel(17 * 60 + 30)).toBe("5:30 pm");
    expect(clockLabel(9 * 60 + 5)).toBe("9:05 am");
    expect(clockLabel(0)).toBe("12 am");
  });
});
