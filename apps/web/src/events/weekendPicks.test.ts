import { describe, expect, it } from "vitest";

import type { PublishedEvent } from "./schema";
import { aboutPick, weekendPicks } from "./weekendPicks";

import { bundledEvents } from "@/test/publishedReads";

const base = bundledEvents()[0]!;
const MONDAY = "2027-01-04";
const FRIDAY = "2027-01-08";
const SATURDAY = "2027-01-09";

function event(
  name: string,
  words: string,
  venue: string,
  overrides: Partial<PublishedEvent> = {},
): PublishedEvent {
  return {
    ...base,
    id: `${name}-${words}-${venue}`.toLowerCase().replace(/[^a-z0-9]+/gu, "-"),
    name,
    type: "event",
    audience: "adults",
    description: "A band plays.",
    relevance: undefined,
    admission: undefined,
    isRecurring: false,
    dateOrCadence: words,
    occurrenceDates: [words.slice(0, 10)],
    rangeEndDate: null,
    host: venue,
    organization: { ...base.organization, id: `organization:${venue}` },
    venue,
    ...overrides,
  };
}

const names = (events: PublishedEvent[], today = MONDAY) =>
  weekendPicks(events, today).days.flatMap(({ picks }) =>
    picks.map(({ name }) => name),
  );

describe("aboutPick", () => {
  it("keeps the organizer's own sentences", () => {
    expect(
      aboutPick("A special celebration. All are welcome. And then th…", "Gala"),
    ).toBe("A special celebration. All are welcome.");
  });

  it("says nothing when they wrote only links, door rules or the name", () => {
    for (const text of [
      null,
      "Friday at 9:15pm, Helium welcomes HaHa Davis. Click here for tickets.",
      "MNM Presents HAHA DAVIS 2-NIGHT PASSES Ages 16+ Government Issued ID Required",
    ]) {
      expect(aboutPick(text, "HaHa Davis")).toBeNull();
    }
  });

  it("does not cut a sentence at an abbreviation or leave a stray word", () => {
    expect(
      aboutPick("Watch the Bills vs. Dolphins on the big screen.", "Party"),
    ).toBe("Watch the Bills vs. Dolphins on the big screen.");
    expect(aboutPick("Dolphins.", "Party")).toBeNull();
    expect(
      aboutPick("About this event Skip the line and come early!", "Party"),
    ).toBe("Skip the line and come early!");
  });
});

describe("weekendPicks", () => {
  it("lists a show two calendars post once, with the organizer's showings", () => {
    const picks = weekendPicks(
      [
        event("Mersiv – Live", `${FRIDAY} 7:00 PM`, "Town Ballroom", {
          description: "Mersiv plays two sets, early and late.",
        }),
        event("Mersiv - Live", `${FRIDAY} 9:15 PM`, "Town Ballroom"),
        event("Mersiv- Live", `${FRIDAY} 8:00 PM`, "Town Ballroom, Main St", {
          organization: { ...base.organization, id: "organization:downtown" },
        }),
      ],
      MONDAY,
    );
    expect(picks.count).toBe(1);
    expect(picks.posted).toBe(3);
    expect(picks.days[0]?.picks[0]?.showings).toEqual([
      { date: FRIDAY, time: "7:00 PM" },
      { date: FRIDAY, time: "9:15 PM" },
    ]);
  });

  it("leaves out what has no real time, no place yet, or isn't an outing", () => {
    expect(
      names([
        event("Book Sale", FRIDAY, "Main Library"),
        event("Tu Bishvat", `${FRIDAY} 12:00 AM`, "Temple"),
        event("Super Sunday", `${FRIDAY} 9:00 AM`, "To Be Determined"),
        event("call for submissions: Show", `${FRIDAY} 11:30 PM`, "Gallery"),
        event("Albert Lee", `${FRIDAY} 8:00 PM`, "Tavern"),
      ]),
    ).toEqual(["Albert Lee"]);
  });

  it("takes one thing from each place a day and at most five", () => {
    const rooms = ["A Hall", "B Hall", "C Hall", "D Hall", "E Hall", "F Hall"];
    const picks = names([
      ...rooms.map((room, index) =>
        event(`Show ${index}`, `${SATURDAY} ${index + 1}:00 PM`, room),
      ),
      event("Second Show", `${SATURDAY} 9:00 PM`, "A Hall"),
      event("Film", `${SATURDAY} 9:30 PM`, "A Hall Theatre"),
    ]);
    expect(picks).toHaveLength(5);
    expect(
      picks.filter((name) => ["Show 0", "Second Show", "Film"].includes(name)),
    ).toHaveLength(1);
  });

  it("puts one-off events ahead of a weekly one", () => {
    const weekly = event("Trivia", `${FRIDAY} 7:00 PM`, "Bar", {
      occurrenceDates: [FRIDAY, "2027-01-15", "2027-01-22", "2027-01-29"],
    });
    expect(
      names([weekly, event("One Night", `${FRIDAY} 8:00 PM`, "Bar")]),
    ).toEqual(["One Night"]);
  });

  it("drops the date a calendar put in front of the name", () => {
    expect(
      names([
        event(
          "1/8 7:00 PM University at Buffalo Wrestling vs Kent",
          `${FRIDAY} 7:00 PM`,
          "Alumni Arena",
        ),
      ]),
    ).toEqual(["University at Buffalo Wrestling vs Kent"]);
  });

  it("starts from today once the weekend is under way", () => {
    expect(
      names(
        [
          event("Friday Show", `${FRIDAY} 7:00 PM`, "A Hall"),
          event("Saturday Show", `${SATURDAY} 7:00 PM`, "A Hall"),
        ],
        SATURDAY,
      ),
    ).toEqual(["Saturday Show"]);
  });

  it("keeps a two-night show for the second night once the first has started", () => {
    const show = event("Two Nights", `${FRIDAY} 7:00 PM`, "A Hall", {
      occurrenceDates: [FRIDAY, SATURDAY],
      dateOrCadence: "7:00 PM",
    });
    expect(
      weekendPicks([show], FRIDAY).days[0]?.picks[0]?.showings,
    ).toMatchObject([{ date: FRIDAY }, { date: SATURDAY }]);
    expect(weekendPicks([show], FRIDAY, 20 * 60).days).toMatchObject([
      { date: SATURDAY, picks: [{ name: "Two Nights" }] },
    ]);
  });

  it("leaves out what already started today", () => {
    const events = [
      event("Breakfast", `${FRIDAY} 7:30 AM`, "Cafe"),
      event("Show", `${FRIDAY} 8:00 PM`, "A Hall"),
    ];
    expect(weekendPicks(events, FRIDAY, 13 * 60).days[0]?.picks).toMatchObject([
      { name: "Show" },
    ]);
  });
});
