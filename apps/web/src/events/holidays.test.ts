import { describe, expect, it } from "vitest";

import {
  HOLIDAY_THEMES,
  HOLIDAY_THEME_SLUGS,
  findHolidayTheme,
  holidaySeason,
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
    expect(findHolidayTheme("christmas")?.label).toBe("Christmas & lights");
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
    ["Breakfast with Santa", "zoo event", ["christmas"]],
    ["Letter to Santa", "library craft", ["christmas"]],
    ["Niagara Square Tree Lighting", "community event", ["christmas"]],
    ["Holiday Market at the Pierce Arrow", "market", ["christmas"]],
    ["Festival of Lights", "family event", ["christmas"]],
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
    ["Noon Year's Eve", "family event", ["new-years-eve"]],
    ["NYE at Canalside", "party", ["new-years-eve"]],
    ["Community Menorah Lighting", "community event", ["hanukkah"]],
    ["Chanukah Celebration", "community event", ["hanukkah"]],
    ["Kwanzaa Celebration", "community event", ["kwanzaa"]],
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
  ])("leaves out %s (%s)", (name, type) => {
    expect(themesOf(name, type)).toEqual([]);
  });

  it("reads strong words in a description but not a passing 'holiday'", () => {
    expect(
      themesOf(
        "Downtown Saturday",
        "community event",
        "The tree lighting starts at 6.",
      ),
    ).toEqual(["christmas"]);
    expect(
      themesOf(
        "Board Game Night",
        "meetup",
        "We meet through the holiday season.",
      ),
    ).toEqual([]);
  });
});

describe("holiday season windows", () => {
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
      start: "2026-12-26",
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
