import { describe, expect, it } from "vitest";

import type { PublishedEvent } from "./schema";
import { buildEventWeek } from "./week";
import { cardIsPast, weekToday } from "./weekShown";
import { itemCards, WEEK_FOLD_AT, weekDatesFor } from "./weekView";
import { bundledEvents } from "@/test/publishedReads";

const base = bundledEvents()[0]!;
function event(
  id: string,
  dateOrCadence: string,
  occurrenceDates: string[],
  overrides: Partial<PublishedEvent> = {},
): PublishedEvent {
  return {
    ...base,
    id,
    name: `Event ${id}`,
    type: "developer meetup",
    relevance: undefined,
    dateOrCadence,
    occurrenceDates,
    rangeEndDate: null,
    venue: "Tri-Main Center, 2495 Main Street",
    host: "Example Host",
    audience: "Buffalo professionals",
    organization: { ...base.organization, id: `org-${id}` },
    organizationRecord: undefined,
    admission: undefined,
    ...overrides,
  };
}

const today = "2026-12-09";
const noHosts = () => null;

describe("buildEventWeek", () => {
  it("lays out seven days from today and places a card at its hour", () => {
    const week = buildEventWeek(
      [event("a", "2026-12-10 6:00 PM to 8:00 PM", ["2026-12-10"])],
      today,
      noHosts,
    );
    expect(week.days.map((day) => day.date)).toEqual([
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
      "2026-12-13",
      "2026-12-14",
      "2026-12-15",
    ]);
    expect(week.days[0]!.weekday).toBe("Wed");
    const [item] = week.days[1]!.hours[18]!;
    const card = itemCards(item!)[0]!;
    expect(card.start).toBe(18 * 60);
    expect(card.end).toBe(20 * 60);
    expect(card.timeLabel).toBe("6:00 PM to 8:00 PM");
    expect(week.firstHour).toBe(18);
    expect(week.count).toBe(1);
  });

  it("places every occurrence in the week, not just the next one", () => {
    const week = buildEventWeek(
      [
        event("r", "Tuesdays and Thursdays 7:00 PM", [
          "2026-12-10",
          "2026-12-15",
          "2026-12-17",
        ]),
      ],
      today,
      noHosts,
    );
    expect(week.days.map((day) => day.count)).toEqual([0, 1, 0, 0, 0, 0, 1]);
  });

  it("never invents an end the host did not publish", () => {
    const week = buildEventWeek(
      [event("s", "2026-12-11 7:00 PM", ["2026-12-11"])],
      today,
      noHosts,
    );
    const card = itemCards(week.days[2]!.hours[19]![0]!)[0]!;
    expect(card.end).toBeNull();
    expect(card.timeLabel).toBe("7:00 PM");
  });

  it("puts untimed events in the day head", () => {
    const week = buildEventWeek(
      [event("u", "2026-12-12", ["2026-12-12"])],
      today,
      noHosts,
    );
    expect(week.days[3]!.allDay).toHaveLength(1);
    expect(Object.keys(week.days[3]!.hours)).toHaveLength(0);
  });

  it("folds a host's busy day into one stack", () => {
    const host = { ...base.organization, id: "org-library" };
    const events = Array.from({ length: WEEK_FOLD_AT }, (_, index) =>
      event(`l${index}`, `2026-12-10 ${index + 10}:00 AM`, ["2026-12-10"], {
        host: "Library",
        organization: host,
      }),
    );
    const week = buildEventWeek(events, today, noHosts);
    const day = week.days[1]!;
    expect(Object.values(day.hours).flat()).toHaveLength(0);
    expect(day.allDay).toHaveLength(1);
    expect(day.allDay[0]!.kind).toBe("stack");
    expect(itemCards(day.allDay[0]!)).toHaveLength(WEEK_FOLD_AT);
    expect(day.count).toBe(WEEK_FOLD_AT);
    expect(week.hosts).toBe(1);
  });

  it("keeps a run spanning the week out of the grid", () => {
    const week = buildEventWeek(
      [
        event(
          "x",
          "2026-11-01 to 2027-01-31 Tuesday/Thursday 9:00 AM to 10:30 AM",
          ["2026-11-01"],
          { rangeEndDate: "2027-01-31" },
        ),
      ],
      today,
      noHosts,
    );
    expect(week.running.map((card) => card.key)).toEqual([`x@${today}`]);
    expect(week.count).toBe(0);
    // The host's own cadence, never an "open all week" claim.
    expect(week.running[0]!.schedule).toBe(
      "2026-11-01 to 2027-01-31 Tuesday/Thursday 9:00 AM to 10:30 AM",
    );
  });

  it("shows free only when the source said so and links the host page", () => {
    const week = buildEventWeek(
      [
        event("f", "2026-12-13 1:00 PM", ["2026-12-13"], {
          admission: "free",
        }),
      ],
      today,
      (id) => (id === "org-f" ? "example-host" : null),
    );
    const card = itemCards(week.days[4]!.hours[13]![0]!)[0]!;
    expect(card.admission).toBe("free");
    expect(card.hostPath).toBe("/organizations/example-host");
  });
});

describe("the reader's clock", () => {
  const week = buildEventWeek(
    [
      event("run", "2026-12-09 6:00 PM to 9:00 PM", ["2026-12-09"]),
      event("open", "2026-12-09 6:00 PM", ["2026-12-09"]),
      event("later", "2026-12-10 6:00 PM", ["2026-12-10"]),
    ],
    today,
    noHosts,
  );
  const card = (id: string) =>
    week.days
      .flatMap((day) => Object.values(day.hours).flat())
      .flatMap(itemCards)
      .find((entry) => entry.key.startsWith(`${id}@`))!;

  it("names today from the clock, so a page cached past midnight moves on", () => {
    expect(weekToday(week, null)).toBe("2026-12-09");
    expect(weekToday(week, { date: "2026-12-10", minutes: 30 })).toBe(
      "2026-12-10",
    );
    // A clock outside the week leaves the build's day standing.
    expect(weekToday(week, { date: "2027-01-05", minutes: 0 })).toBe(
      "2026-12-09",
    );
  });

  it("keeps an event lit until its published end", () => {
    const at = (minutes: number) => ({ date: today, minutes });
    expect(cardIsPast(card("run"), at(19 * 60))).toBe(false);
    expect(cardIsPast(card("run"), at(21 * 60 + 1))).toBe(true);
    // No end published: the start is all we know.
    expect(cardIsPast(card("open"), at(18 * 60 + 1))).toBe(true);
    expect(cardIsPast(card("later"), at(23 * 60))).toBe(false);
  });

  it("dims an earlier day whole once the clock has moved on", () => {
    expect(cardIsPast(card("run"), { date: "2026-12-10", minutes: 0 })).toBe(
      true,
    );
    expect(cardIsPast(card("run"), null)).toBe(false);
  });
});

describe("weekDatesFor", () => {
  // 2026-12-09 is a Wednesday: the week runs Wednesday to Tuesday.
  const week = buildEventWeek([], today, noHosts);

  it("shows all seven days with no when", () => {
    expect(weekDatesFor(week, null, today)).toHaveLength(7);
  });

  it("shows today alone for ?when=today, by the reader's day", () => {
    expect(weekDatesFor(week, "today", today)).toEqual(["2026-12-09"]);
    expect(weekDatesFor(week, "today", "2026-12-10")).toEqual(["2026-12-10"]);
  });

  it("shows the coming Friday to Sunday for ?when=weekend", () => {
    expect(weekDatesFor(week, "weekend", today)).toEqual([
      "2026-12-11",
      "2026-12-12",
      "2026-12-13",
    ]);
  });

  it("shows only what is left of a weekend under way, never the next Friday", () => {
    // Saturday's week runs Saturday to Friday.
    const saturday = buildEventWeek([], "2026-12-12", noHosts);
    expect(weekDatesFor(saturday, "weekend", "2026-12-12")).toEqual([
      "2026-12-12",
      "2026-12-13",
    ]);
  });
});
