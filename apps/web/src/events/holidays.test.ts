import { describe, expect, it } from "vitest";

import {
  HOLIDAY_THEMES,
  HOLIDAY_THEME_SLUGS,
  findHolidayTheme,
  holidaySeason,
  isHolidayBrowseSeason,
  occurrenceWithin,
  themeWindow,
  type HolidayEventInput,
  type HolidayThemeSlug,
} from "./holidays";

function themesOf(
  name: string,
  type = "event",
  description: string | null = null,
): HolidayThemeSlug[] {
  const event: HolidayEventInput = { name, type, description };
  return HOLIDAY_THEMES.filter((theme) => theme.matches(event)).map(
    (theme) => theme.slug,
  );
}

describe("holiday theme rules", () => {
  it("has one rule per slug", () => {
    expect(HOLIDAY_THEMES.map((theme) => theme.slug)).toEqual([
      ...HOLIDAY_THEME_SLUGS,
    ]);
    expect(findHolidayTheme("christmas")?.label).toBe("Christmas & holidays");
    expect(findHolidayTheme("halloween")).toBeNull();
  });

  it.each([
    ["Buffalo Turkey Trot", "race", ["thanksgiving"]],
    ["Thanksgiving Story Time", "library storytime", ["thanksgiving"]],
    [
      "Y.E.S. Craft Night: Turkey Takeover",
      "library craft and thanksgiving",
      ["thanksgiving"],
    ],
    ["Cookbook Club: Friendsgiving", "library program", ["thanksgiving"]],
    // "Holiday" plus Thanksgiving belongs to Thanksgiving alone.
    [
      "Holiday Appetizers with the Storybook Cook",
      "library holiday and thanksgiving",
      ["thanksgiving"],
    ],
    ["Breakfast with Santa", "zoo event", ["christmas", "santa-and-kids"]],
    ["Letter to Santa", "library craft", ["christmas", "santa-and-kids"]],
    [
      "Niagara Square Tree Lighting",
      "community event",
      ["christmas", "tree-lightings"],
    ],
    [
      "Holiday Market at the Pierce Arrow",
      "market",
      ["christmas", "holiday-markets"],
    ],
    [
      "Festival of Lights",
      "family event",
      ["christmas", "holiday-lights", "santa-and-kids"],
    ],
    ["The Nutcracker", "dance performance", ["nutcracker-and-holiday-shows"]],
    [
      "A Christmas Carol",
      "theater",
      ["christmas", "nutcracker-and-holiday-shows"],
    ],
    [
      "Handel's Messiah at St. Joseph",
      "orchestra concert",
      ["nutcracker-and-holiday-shows"],
    ],
    [
      "Holiday Pops",
      "orchestra concert",
      ["christmas", "nutcracker-and-holiday-shows"],
    ],
    [
      "Jingle Bell Jam",
      "orchestra concert",
      ["christmas", "nutcracker-and-holiday-shows"],
    ],
    ["New Year's Eve Gala", "party", ["new-years-eve"]],
    ["Noon Year's Eve", "family event", ["new-years-eve", "noon-years-eve"]],
    [
      '"Noon" Year\'s Eve Family Dance Party',
      "library program",
      ["new-years-eve", "noon-years-eve"],
    ],
    [
      "New Years Eve Baby Rave",
      "library storytime",
      ["new-years-eve", "noon-years-eve"],
    ],
    ["NYE at Canalside", "party", ["new-years-eve"]],
    ["Community Menorah Lighting", "community event", ["hanukkah"]],
    ["Chanukah Celebration", "community event", ["hanukkah"]],
    ["Kwanzaa Celebration", "community event", ["kwanzaa"]],
    [
      "39th Annual Buffalo BallDrop at the Electric Tower",
      "downtown Buffalo event",
      ["new-years-eve"],
    ],
    ["MLK Day of Service & Celebration", "university event", ["mlk-day"]],
    ["Galentine's Day Paint Night", "class", ["valentines-day"]],
    ["St. Patrick’s Day Parade", "parade", ["st-patricks-day"]],
    ["Easter Egg Hunt", "family event", ["easter"]],
    ["Dyngus Day Polka Party", "party", ["dyngus-day"]],
  ])("files %s (%s)", (name, type, expected) => {
    expect(themesOf(name, type)).toEqual(expected);
  });

  it.each([
    ["Christmas in July Sale", "market"],
    ["Turkey Brining Cooking Class", "cooking class"],
    ["Family Craft Night - Cozy Sock Turkeys", "library craft"],
    ["Infosec 716 November Pre-Holiday Meetup", "security community meetup"],
    [
      "Alzheimer's Association Caregiving through the Holidays",
      "library discussion group",
    ],
    ["Monster Mash Dance Party", "library halloween and holiday"],
    ["Beautiful: The Carole King Musical", "musical"],
    ["Auroral Lights & Starry Nights Planetarium Program", "campus event"],
    ["Conservation Conversation: Avian Adventures", "zoo event"],
    ["Lunar New Year Celebration", "community event"],
    ["Library closed: holiday hours", "closure"],
    ["Mass at St. Patrick's Church", "community event"],
    ["Easter Seals Fundraiser", "community event"],
  ])("leaves out %s (%s)", (name, type) => {
    expect(themesOf(name, type)).toEqual([]);
  });

  it("leaves out a craft table that only mentions New Year's Eve", () => {
    expect(
      themesOf(
        "Drop In Craft Tables",
        "library craft",
        "For children: pinecone trees and New Year's Eve Party Crackers",
      ),
    ).toEqual([]);
  });

  it("keeps a later holiday's window until it ends", () => {
    const mlk = findHolidayTheme("mlk-day")!;
    const window = { start: "2027-01-02", end: "2027-01-31" };
    expect(themeWindow(mlk, "2026-12-23")).toEqual(window);
    expect(themeWindow(mlk, "2027-01-15")).toEqual(window);
    expect(themeWindow(mlk, "2027-02-01").start).toBe("2028-01-02");
  });

  it("reads strong words in a description but not a passing 'holiday'", () => {
    expect(
      themesOf(
        "Downtown Saturday",
        "community event",
        "The tree lighting starts at 6.",
      ),
    ).toEqual(["christmas", "tree-lightings"]);
    expect(
      themesOf(
        "Board Game Night",
        "meetup",
        "We meet through the holiday season.",
      ),
    ).toEqual([]);
  });
});

describe("specific holiday searches", () => {
  it.each([
    ["tree-lightings", "East Aurora Tree Lighting", "community event", null],
    [
      "tree-lightings",
      "Downtown Celebration",
      "community event",
      "Join the lighting of the Christmas tree at 6pm.",
    ],
    ["holiday-markets", "Holiday Craft Fair", "market", null],
    [
      "holiday-markets",
      "Artisans at the Hall",
      "market",
      "Shop our holiday market for handmade gifts.",
    ],
    ["holiday-lights", "Holiday Light Display", "community event", null],
    ["santa-and-kids", "Santa Storytime", "library storytime", null],
    ["santa-and-kids", "Christmas Craft Morning", "children's program", null],
    ["new-years-eve", "New Year’s Eve Celebration", "party", null],
    [
      "hanukkah",
      "Community Celebration",
      "community event",
      "Join us for Hanukkah stories and songs.",
    ],
    ["kwanzaa", "Kwanzaa at the Library", "library program", null],
  ])(
    "matches %s from the source's own text: %s",
    (slug, name, type, description) => {
      expect(findHolidayTheme(slug)!.matches({ name, type, description })).toBe(
        true,
      );
    },
  );

  it.each([
    [
      "thanksgiving",
      "Independent Preschool Storytime",
      "No storytime on Thanksgiving (November 26th).",
    ],
    [
      "thanksgiving",
      "Sign With Me",
      "No session Thanksgiving because the library will be closed.",
    ],
    [
      "holiday-markets",
      "November Craft Fair",
      "Handmade work by local artists.",
    ],
    [
      "holiday-lights",
      "Laser Light Show",
      "Music and lasers at the planetarium.",
    ],
    [
      "christmas",
      "Reindeer Habitats",
      "Learn how reindeer survive in the Arctic.",
    ],
    [
      "santa-and-kids",
      "Christmas Cocktail Party",
      "An evening for adults, ages 21+.",
    ],
    ["hanukkah", "Holiday Craft Morning", "Make a winter decoration."],
    ["kwanzaa", "Community Holiday Party", null],
    ["new-years-eve", "Lunar New Year's Eve", "Celebrate Lunar New Year."],
  ])("does not infer %s for %s", (slug, name, description) => {
    expect(
      findHolidayTheme(slug)!.matches({ name, type: "event", description }),
    ).toBe(false);
  });

  it("does not turn a song lyric or a place named Santa into a Santa visit", () => {
    expect(
      findHolidayTheme("christmas")!.matches({
        name: "Santa Cruz Guitar Night",
        type: "concert",
        description: null,
      }),
    ).toBe(false);
    const theme = findHolidayTheme("santa-and-kids")!;
    expect(
      theme.matches({
        name: "Honky Tonk Holiday Show",
        type: "live music",
        description: "Songs include Santa Claus Wants Some Lovin.",
      }),
    ).toBe(false);
    expect(
      theme.matches({
        name: "Santa Cruz Guitar Night",
        type: "concert",
        description: null,
      }),
    ).toBe(false);
  });

  it("requires source-stated free admission, not a free photo or missing price", () => {
    const theme = findHolidayTheme("free-holiday-events")!;
    const event = {
      name: "Christmas Concert",
      type: "concert",
      description: "A free photo is included with your ticket.",
    };
    expect(theme.matches(event)).toBe(false);
    expect(theme.matches({ ...event, admission: "paid" })).toBe(false);
    expect(theme.matches({ ...event, admission: "free" })).toBe(true);
    expect(
      theme.matches({
        name: "Book Club",
        type: "library program",
        description: null,
        admission: "free",
      }),
    ).toBe(false);
  });
});

describe("holiday season windows", () => {
  it("shows seasonal browse links from October through January 6", () => {
    expect(
      ["2026-09-30", "2026-10-01", "2027-01-06", "2027-01-07"].map(
        isHolidayBrowseSeason,
      ),
    ).toEqual([false, true, true, false]);
  });

  it("names the season by its November", () => {
    expect(holidaySeason("2026-10-30")).toEqual({
      year: 2026,
      start: "2026-11-01",
      end: "2027-01-06",
    });
    expect(holidaySeason("2027-01-02").year).toBe(2026);
    expect(holidaySeason("2027-01-07").year).toBe(2027);
  });

  it("gives each theme its own window", () => {
    expect(
      themeWindow(findHolidayTheme("thanksgiving")!, "2026-10-30"),
    ).toEqual({
      start: "2026-11-01",
      end: "2026-11-30",
    });
    expect(
      themeWindow(findHolidayTheme("new-years-eve")!, "2026-12-31"),
    ).toEqual({
      start: "2026-12-30",
      end: "2027-01-01",
    });
  });

  it("finds the first date inside a window, and a run under way", () => {
    const single = { occurrenceDates: ["2026-07-25"], rangeEndDate: null };
    expect(occurrenceWithin(single, "2026-11-01", "2027-01-06")).toBeNull();
    const weekly = {
      occurrenceDates: ["2026-10-28", "2026-11-04", "2026-11-11"],
      rangeEndDate: null,
    };
    expect(occurrenceWithin(weekly, "2026-11-01", "2026-11-30")).toBe(
      "2026-11-04",
    );
    const run = { occurrenceDates: ["2026-11-20"], rangeEndDate: "2027-01-03" };
    expect(occurrenceWithin(run, "2026-12-26", "2027-01-01")).toBe(
      "2026-12-26",
    );
  });
});
