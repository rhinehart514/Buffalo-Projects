import { describe, expect, it } from "vitest";

import type { PublishedEvent } from "./schema";
import { buildEventWeek } from "./week";
import {
  openingDay,
  repeatedRuns,
  searchText,
  showDay,
  showWeek,
  type WeekAsk,
  weekCards,
  weekNow,
} from "./weekShown";
import { itemCards } from "./weekView";

import { bundledEvents } from "@/test/publishedReads";

const base = bundledEvents()[0]!;
// A Wednesday.
const today = "2026-12-09";

function event(
  id: string,
  dateOrCadence: string,
  overrides: Partial<PublishedEvent> = {},
): PublishedEvent {
  return {
    ...base,
    id,
    name: `Event ${id}`,
    type: "meetup",
    relevance: undefined,
    dateOrCadence,
    occurrenceDates: [dateOrCadence.slice(0, 10)],
    rangeEndDate: null,
    venue: "Angola Public Library, 34 N Main St, Angola, NY 14006",
    host: "Infosec 716",
    organization: { ...base.organization, id: "org-infosec" },
    organizationRecord: undefined,
    admission: undefined,
    ...overrides,
  };
}

const at = (host: string, id: string) => ({
  host,
  organization: { ...base.organization, id },
});
const place = at("Buffalo Place", "org-place");
const federation = at("Jewish Federation of Greater Buffalo", "org-fed");

const build = (events: PublishedEvent[], start = today) =>
  buildEventWeek(events, start, () => null);

const everything: WeekAsk = {
  only: null,
  query: null,
  when: null,
  later: false,
};
const names = (week: ReturnType<typeof build>, ask: Partial<WeekAsk>) =>
  showWeek(week, { ...everything, ...ask }, today).days.flatMap((day) =>
    [...day.allDay, ...[...day.hours.values()].flat()]
      .flatMap(itemCards)
      .map((card) => card.name),
  );

describe("a search", () => {
  const week = build([
    event("a", "2026-12-09 6:00 PM", { name: "AI Night" }),
    event("b", "2026-12-10 6:00 PM", { name: "Retail Trailblazers" }),
    event("c", "2026-12-11 6:00 PM", { name: "Open Hack", ...place }),
  ]);

  it("matches where a word starts, never inside one", () => {
    expect(names(week, { query: "ai" })).toEqual(["AI Night"]);
    expect(names(week, { query: "ret" })).toEqual(["Retail Trailblazers"]);
  });

  it("needs every word, across the name, the host and the venue", () => {
    expect(names(week, { query: "hack buffalo" })).toEqual(["Open Hack"]);
    expect(names(week, { query: "hack infosec" })).toEqual([]);
    expect(names(week, { query: "angola library" })).toHaveLength(3);
  });

  it("is none when it holds no letter or number", () => {
    expect(searchText("  AI night ")).toBe("AI night");
    expect(searchText(" ?! ")).toBeNull();
    expect(searchText(null)).toBeNull();
  });
});

describe("events on several days", () => {
  const market = (id: string, date: string) =>
    event(id, date, { name: "Holiday market", ...place });

  it("lists an untimed event that comes back on several days once", () => {
    const week = build([
      market("m1", "2026-12-09"),
      market("m2", "2026-12-10"),
      market("m3", "2026-12-11"),
      event("solo", "2026-12-10 6:00 PM"),
    ]);
    const runs = repeatedRuns(week.days, () => true);
    expect(runs).toHaveLength(1);
    expect(runs[0]!.dates).toEqual(["2026-12-09", "2026-12-10", "2026-12-11"]);

    const shown = showWeek(week, everything, today);
    expect(shown.spanning.map((run) => run.when)).toEqual(["Wed–Fri"]);
    expect(names(week, {})).toEqual(["Event solo"]);
    // Each day still counts it, and a phone lists it on each of its days.
    expect(shown.days.map((day) => day.count).slice(0, 4)).toEqual([
      1, 2, 1, 0,
    ]);
    expect(shown.spanningOn("2026-12-10")).toHaveLength(1);
    expect(shown.spanningOn("2026-12-12")).toEqual([]);
  });

  it("keeps an untimed event on one day in that day", () => {
    const once = build([market("m1", "2026-12-09")]);
    expect(repeatedRuns(once.days, () => true)).toEqual([]);
  });

  it("lists what runs all week on the week's first day alone", () => {
    const week = build([
      event("exhibit", "2026-12-01 to 2026-12-31", {
        occurrenceDates: ["2026-12-01"],
        rangeEndDate: "2026-12-31",
      }),
    ]);
    const shown = showWeek(week, everything, today);
    expect(shown.spanning.map((run) => run.when)).toEqual(["All week"]);
    expect(shown.spanningOn(today)).toHaveLength(1);
    expect(shown.spanningOn("2026-12-10")).toEqual([]);
    expect(shown.empty).toBe(false);
  });
});

describe("a filtered weekend (found on /events, 2026-12-16)", () => {
  // A host with four Sunday events folds into a pile; one is free, 1:30 to 4:30.
  const weekend = build([
    ...["a", "b", "c"].map((id) =>
      event(`fed-${id}`, "2026-12-13 6:00 PM", federation),
    ),
    event("art", "2026-12-13 1:30 PM to 4:30 PM", {
      name: "Make and Take Art Days",
      admission: "free",
      ...federation,
    }),
    event("friday", "2026-12-11 6:00 PM"),
    // Free by its title, as the Free events page counts it.
    event("family", "2026-12-12 6:00 PM", { name: "Free Family Day" }),
  ]);
  const free = (card: { topics: readonly string[] }) =>
    card.topics.includes("free");

  it("puts a timed event that leaves a host's pile at its hour, not all day", () => {
    const day = weekend.days.find((each) => each.date === "2026-12-13")!;
    // Unfiltered, the four fold into one pile.
    expect(day.allDay).toHaveLength(1);
    const shown = showDay(day, free);
    expect(shown.allDay).toEqual([]);
    expect(shown.hours.get(13)?.map((item) => item.kind)).toEqual(["card"]);
  });

  it("folds a pile away only when nothing is filtered", () => {
    const sunday = (ask: Partial<WeekAsk>) =>
      showWeek(weekend, { ...everything, ...ask }, today).days.find(
        (day) => day.day.date === "2026-12-13",
      )!;
    expect(sunday({}).piles).toHaveLength(1);
    const searched = sunday({ query: "federation" });
    expect(searched.piles).toEqual([]);
    expect(searched.allDay.map((item) => item.kind)).toEqual(["stack"]);
  });

  it("counts every span through the filter", () => {
    const shown = showWeek(
      weekend,
      { ...everything, only: "free", when: "weekend" },
      today,
    );
    expect(shown.figures).toEqual([
      { span: null, label: "This week", value: 2 },
      { span: "today", label: "Today", value: 0 },
      { span: "weekend", label: "This weekend", value: 2 },
    ]);
    expect([shown.total, shown.listed]).toEqual([2, 6]);
    expect([shown.period, shown.span]).toEqual([
      "this weekend",
      "Fri 11–Sun 13",
    ]);
    // Friday has nothing free, so a phone opens on Saturday.
    expect(openingDay(shown.days, null, today).day.date).toBe("2026-12-12");
    expect(openingDay(shown.days, "2026-12-11", today).day.date).toBe(
      "2026-12-11",
    );
  });

  it("names a later week by its Monday, with one figure and no today", () => {
    const later = build([event("demo", "2027-01-05 6:00 PM")], "2027-01-04");
    const shown = showWeek(later, { ...everything, later: true }, "");
    expect(shown.figures).toEqual([
      { span: null, label: "Week of Jan 4", value: 1 },
    ]);
    expect(shown.period).toBe("in the week of Jan 4");
    expect(shown.span).toBe("Mon 4–Sun 10");
  });
});

describe("the reader's clock", () => {
  const week = build([
    event("early", "2026-12-09 5:00 PM to 7:00 PM"),
    event("open-end", "2026-12-09 5:30 PM"),
    event("late", "2026-12-09 7:18 PM"),
    event("tomorrow", "2026-12-10 7:18 PM"),
  ]);
  const { days } = showWeek(week, everything, today);
  const cards = weekCards(week);
  const card = (id: string, date = today) => cards.get(`${id}@${date}`)!;

  it("says what is on now and what starts next", () => {
    const clock = weekNow(days, { date: today, minutes: 19 * 60 - 1 }, today);
    expect(clock.onNow).toBe(1);
    expect(clock.next).toBe("Starts in 19 min");
    expect(clock.statusOf(card("early"))).toBe("On now");
    // No published end, so it is never called under way.
    expect(clock.statusOf(card("open-end"))).toBeNull();
    expect(clock.statusOf(card("late"))).toBe("Starts in 19 min");
    expect(clock.statusOf(card("tomorrow", "2026-12-10"))).toBeNull();
  });

  it("says nothing before the clock is read or on another day", () => {
    for (const now of [null, { date: "2026-12-20", minutes: 600 }]) {
      const clock = weekNow(days, now, today);
      expect([clock.minutes, clock.onNow, clock.next]).toEqual([null, 0, null]);
    }
  });
});
