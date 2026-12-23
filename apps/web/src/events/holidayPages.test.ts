import { describe, expect, it } from "vitest";

import {
  buildHolidayHubPage,
  buildHolidayThemePage,
  holidayHubTitle,
  holidayBrowseLinks,
  holidayThemeTitle,
  indexableHolidayPages,
  summarizeHolidayThemes,
  venueAndTown,
} from "./holidayPages";
import { HOLIDAY_THEMES, findHolidayTheme } from "./holidays";
import { getPublicEvents } from "./publicIndex";
import type { PublishedEvent } from "./schema";

import { TITLE_LIMIT } from "@/lib/searchSnippet";

const TODAY = "2026-10-30";
const UPDATED = "2026-10-30T11:28:38.042Z";
const base: PublishedEvent = {
  id: "community-holiday-program",
  name: "Community Holiday Program",
  eventFamily: "Example Host",
  type: "community event",
  status: "upcoming",
  dateOrCadence: "2026-12-05 7:00 PM",
  host: "Example Host",
  venue: "Kleinhans Music Hall, 3 Symphony Circle, Buffalo, NY 14201",
  audience: "all ages",
  sourceUrl: "https://example.org/calendar/community-holiday-program",
  imagePath: null,
  imageAlt: null,
  imageSourceUrl: null,
  startDate: "2026-12-05",
  isRecurring: false,
  feedId: null,
  description: null,
  checkedAt: UPDATED,
  occurrenceDates: ["2026-12-05"],
  rangeEndDate: null,
  seriesId: "community-holiday-program",
  source: {
    id: "source:example-host",
    ownerName: "Example Host",
    canonicalUrl: "https://example.org/calendar",
  },
  organization: { id: "organization:example-host", name: "Example Host" },
  place: {
    id: "place:kleinhans-music-hall",
    label: "Kleinhans Music Hall, 3 Symphony Circle, Buffalo, NY 14201",
  },
};

function event(
  id: string,
  name: string,
  date: string,
  overrides: Partial<PublishedEvent> = {},
): PublishedEvent {
  return {
    ...base,
    id,
    name,
    type: "event",
    description: null,
    relevance: undefined,
    admission: undefined,
    dateOrCadence: `${date} 7:00 PM`,
    occurrenceDates: [date],
    rangeEndDate: null,
    venue: "Kleinhans Music Hall, 3 Symphony Circle, Buffalo, NY 14201",
    place: {
      ...base.place!,
      label: "Kleinhans Music Hall, 3 Symphony Circle, Buffalo, NY 14201",
    },
    host: "Example Host",
    audience: "adults",
    checkedAt: "2026-10-30T11:00:00.000Z",
    ...overrides,
  };
}

const noHost = () => null;

const EVENTS: PublishedEvent[] = [
  event("parade", "Buffalo Thanksgiving Day Parade", "2026-11-26", {
    venue: "Delaware Ave, Buffalo, NY 14202",
    place: { ...base.place!, label: "Delaware Ave, Buffalo, NY 14202" },
    admission: "free",
  }),
  event("trot", "YMCA Turkey Trot", "2026-11-26"),
  event("storytime", "Thanksgiving Story Time", "2026-11-21", {
    type: "library storytime",
  }),
  event("nut-1", "The Nutcracker", "2026-12-04", { type: "dance performance" }),
  event("nut-2", "The Nutcracker", "2026-12-05", { type: "dance performance" }),
  event("pops", "Holiday Pops", "2026-12-17", { type: "orchestra concert" }),
  event("santa", "Breakfast with Santa", "2026-12-12", { type: "zoo event" }),
  // Outside every window or not a holiday event.
  event("july", "Christmas in July", "2027-07-25"),
  event("halloween", "Monster Mash", "2026-10-31", {
    type: "library halloween and holiday",
  }),
  event("spring", "Thanksgiving Recipes Revisited", "2027-03-10"),
];

describe("holiday theme pages", () => {
  it("indexes a theme only at three upcoming events", () => {
    const counts = Object.fromEntries(
      summarizeHolidayThemes(EVENTS, TODAY).map((theme) => [
        theme.slug,
        [theme.count, theme.indexable],
      ]),
    );
    expect(counts).toEqual({
      thanksgiving: [3, true],
      christmas: [2, false],
      "nutcracker-and-holiday-shows": [3, true],
      "tree-lightings": [0, false],
      "holiday-markets": [0, false],
      "holiday-lights": [0, false],
      "santa-and-kids": [1, false],
      "free-holiday-events": [1, false],
      "new-years-eve": [0, false],
      "noon-years-eve": [0, false],
      hanukkah: [0, false],
      kwanzaa: [0, false],
      "mlk-day": [0, false],
      "valentines-day": [0, false],
      "st-patricks-day": [0, false],
      easter: [0, false],
      "dyngus-day": [0, false],
    });
  });

  it("keeps every title within the search limit", () => {
    for (const theme of HOLIDAY_THEMES) {
      expect(holidayThemeTitle(theme, 2026, 999).length).toBeLessThanOrEqual(
        TITLE_LIMIT,
      );
    }
    expect(holidayHubTitle(2026, 999).length).toBeLessThanOrEqual(TITLE_LIMIT);
    expect(holidayHubTitle(2026, 38)).toBe(
      "Holiday Events in Buffalo 2026: 38 upcoming",
    );
  });

  it("lists by day with venue and town, Event JSON-LD, and data answers", () => {
    const page = buildHolidayThemePage(
      findHolidayTheme("thanksgiving")!,
      EVENTS,
      TODAY,
      UPDATED,
      noHost,
    );
    expect(page.title).toBe("Thanksgiving Events in Buffalo 2026: 3 upcoming");
    expect(page.indexable).toBe(true);
    expect(page.groups.map((group) => group.label)).toEqual([
      "Saturday, November 21",
      "Thursday, November 26",
    ]);
    expect(
      page.rows.find((row) => row.name === "YMCA Turkey Trot")?.venue,
    ).toBe("Kleinhans Music Hall, Buffalo");
    expect(page.events).toHaveLength(3);
    expect(page.events[0]).toMatchObject({ "@type": "Event" });

    const answers = Object.fromEntries(
      page.answers.map((entry) => [entry.question, entry.answer]),
    );
    expect(answers["When is the Buffalo Thanksgiving parade?"]).toBe(
      "Buffalo Thanksgiving Day Parade: Nov 26 at Delaware Ave, Buffalo (Example Host).",
    );
    expect(answers["When is the turkey trot in Buffalo?"]).toContain(
      "YMCA Turkey Trot: Nov 26",
    );
    expect(answers["When is Thanksgiving 2026?"]).toBe(
      "Thursday, November 26, 2026. 2 listed events fall within three days of it.",
    );
    expect(answers["Are there free Thanksgiving events in Buffalo?"]).toContain(
      "Buffalo Thanksgiving Day Parade",
    );
  });

  it("asks a named question only when an event answers it", () => {
    const page = buildHolidayThemePage(
      findHolidayTheme("nutcracker-and-holiday-shows")!,
      EVENTS,
      TODAY,
      UPDATED,
      noHost,
    );
    const questions = page.answers.map((entry) => entry.question);
    expect(questions).toContain("When is The Nutcracker in Buffalo?");
    expect(questions).not.toContain(
      "Where is A Christmas Carol playing in Buffalo?",
    );
    expect(
      page.answers.find((entry) => entry.question.includes("Nutcracker in"))
        ?.answer,
    ).toBe(
      "The Nutcracker: Dec 4–5 at Kleinhans Music Hall, Buffalo (Example Host).",
    );

    const empty = buildHolidayThemePage(
      findHolidayTheme("new-years-eve")!,
      EVENTS,
      TODAY,
      UPDATED,
      noHost,
    );
    expect(empty.answers).toEqual([]);
    expect(empty.indexable).toBe(false);
    expect(empty.title).toBe("Things to Do on New Year's Eve in Buffalo 2026");
  });

  it("answers New Year's Eve with December 31, the ball drop first", () => {
    const at = (date: string, time: string) => `${date} ${time}`;
    const page = buildHolidayThemePage(
      findHolidayTheme("new-years-eve")!,
      [
        event("run", "Tribute Band NYE Run", "2026-12-26"),
        event("early", "New Year's Eve Party", "2026-12-30"),
        event("noon", "Noon Year's Eve", "2026-12-31", {
          dateOrCadence: at("2026-12-31", "10:00 AM to 2:00 PM"),
          venue: "Buffalo Zoo",
          place: { ...base.place!, label: "Buffalo Zoo" },
        }),
        event("disco", "NYE Silent Disco", "2026-12-31", {
          dateOrCadence: at("2026-12-31", "8:30 PM"),
        }),
        // The venue's own calendar lists the same party.
        event("disco-2", "Host Presents: NYE Silent Disco", "2026-12-31", {
          dateOrCadence: at("2026-12-31", "9:00 PM"),
        }),
        event("noon-drop", "Noon Year's Eve Ball Drop", "2026-12-30", {
          dateOrCadence: "2026-12-30 to 2026-12-31",
          occurrenceDates: ["2026-12-30", "2026-12-31"],
          venue: "Buffalo History Museum",
          place: { ...base.place!, label: "Buffalo History Museum" },
        }),
        event("drop", "Buffalo BallDrop at the Electric Tower", "2026-12-31", {
          dateOrCadence: at("2026-12-31", "10:00 PM"),
          venue: "",
          place: null,
        }),
      ],
      TODAY,
      UPDATED,
      noHost,
    );
    expect(page.title).toBe(
      "Things to Do on New Year's Eve in Buffalo 2026: 6 upcoming",
    );
    expect(page.intro).toMatch(
      /^Buffalo's ball drop celebration starts at 10 pm on Thursday, December 31\. 6 upcoming/u,
    );
    expect(page.answers[0]).toEqual({
      question: "What is there to do on New Year's Eve in Buffalo?",
      answer:
        "Buffalo's ball drop celebration starts at 10 pm on Thursday, December 31. 5 events are listed that day. At night: NYE Silent Disco (8:30 pm, Kleinhans Music Hall, Buffalo). By day, for kids: Noon Year's Eve (10 am, Buffalo Zoo).",
    });
  });

  it("opens a later holiday on its own year and links it past the season", () => {
    const mlk = ["2027-01-14", "2027-01-17", "2027-01-23"].map((date) =>
      event(`mlk-${date}`, "MLK Celebration", date),
    );
    expect(
      buildHolidayThemePage(
        findHolidayTheme("mlk-day")!,
        mlk,
        TODAY,
        UPDATED,
        noHost,
      ).title,
    ).toBe("MLK Day Events in Buffalo 2027: 3 upcoming");
    expect(holidayBrowseLinks(mlk, "2027-01-10")).toEqual([
      { href: "/events/holidays/mlk-day", label: "MLK Day" },
    ]);
    expect(buildHolidayHubPage(mlk, TODAY, UPDATED, noHost).count).toBe(0);
  });

  it("links only indexable sibling themes", () => {
    const page = buildHolidayThemePage(
      findHolidayTheme("christmas")!,
      EVENTS,
      TODAY,
      UPDATED,
      noHost,
    );
    expect(page.siblings.map((link) => link.slug)).toEqual([
      "thanksgiving",
      "nutcracker-and-holiday-shows",
    ]);
  });
});

describe("seasonal page lifecycle and discovery", () => {
  const marketTheme = findHolidayTheme("holiday-markets")!;
  const markets = [
    event("market-1", "Holiday Craft Fair", "2026-11-15"),
    event("market-2", "Christmas Market", "2026-12-05"),
    event("market-3", "Holiday Bazaar", "2026-12-12"),
  ];

  it("promotes new themes at three events and removes expired pages from the sitemap", () => {
    const page = (events: PublishedEvent[], today = TODAY) =>
      buildHolidayThemePage(marketTheme, events, today, UPDATED, noHost);
    expect(page(markets.slice(0, 2)).indexable).toBe(false);
    expect(page(markets).indexable).toBe(true);
    expect(indexableHolidayPages(markets, TODAY).map((p) => p.path)).toContain(
      "/events/holidays/holiday-markets",
    );
    expect(indexableHolidayPages(markets.slice(0, 2), TODAY)).toEqual([]);
    expect(indexableHolidayPages(markets, "2027-02-01")).toEqual([]);
  });

  it("computes counts, date range and known towns without filling unknown locations", () => {
    const page = buildHolidayThemePage(
      marketTheme,
      markets,
      TODAY,
      UPDATED,
      noHost,
    );
    expect(page.intro).toContain("3 upcoming holiday markets and craft fairs");
    expect(page.intro).toContain("Nov 15–Dec 12");
    expect(page.intro).toContain("Locations include Buffalo.");
    const unknown = markets.map((item) => ({
      ...item,
      venue: "Location to be announced",
      place: null,
    }));
    expect(
      buildHolidayThemePage(marketTheme, unknown, TODAY, UPDATED, noHost).intro,
    ).not.toContain("Locations include");
  });

  it.each(["2027-01-07", "2027-02-01", "2027-10-01"])(
    "keeps the same URL and names next season on %s",
    (today) => {
      const page = buildHolidayThemePage(
        marketTheme,
        markets,
        today,
        UPDATED,
        noHost,
      );
      expect(page.path).toBe("/events/holidays/holiday-markets");
      expect(page.indexable).toBe(false);
      expect(page.intro).toContain(
        "The next listing season starts November 1, 2027.",
      );
      expect(page.groups).toEqual([]);
    },
  );

  it("names next Thanksgiving season after November ends", () => {
    const page = buildHolidayThemePage(
      findHolidayTheme("thanksgiving")!,
      EVENTS,
      "2026-12-01",
      UPDATED,
      noHost,
    );
    expect(page.intro).toContain(
      "The next listing season starts November 1, 2027.",
    );
  });

  it("limits seasonal browse links to the season and links indexable siblings", () => {
    expect(
      holidayBrowseLinks(markets, "2026-10-01").map((link) => link.href),
    ).toContain("/events/holidays/holiday-markets");
    expect(holidayBrowseLinks(markets, "2026-09-30")).toEqual([]);
    expect(holidayBrowseLinks(markets, "2027-01-07")).toEqual([]);
    expect(
      holidayBrowseLinks(markets.slice(0, 2), TODAY).map((link) => link.href),
    ).toEqual(["/events/holidays"]);
  });

  it("keeps unique titles and bounded descriptions across every theme, even empty", () => {
    const pages = HOLIDAY_THEMES.map((theme) =>
      buildHolidayThemePage(theme, markets, TODAY, UPDATED, noHost),
    );
    expect(new Set(pages.map((page) => page.title)).size).toBe(
      HOLIDAY_THEMES.length,
    );
    for (const page of pages) {
      expect(page.title.length).toBeLessThanOrEqual(60);
      expect(page.description.length).toBeLessThanOrEqual(160);
    }
  });
});

describe("holiday hub", () => {
  it("lists each event once, grouped by date", () => {
    const page = buildHolidayHubPage(EVENTS, TODAY, UPDATED, noHost);
    expect(page.count).toBe(7);
    expect(page.indexable).toBe(true);
    expect(page.groups.map((group) => [group.id, group.rows.length])).toEqual([
      ["2026-11-21", 1],
      ["2026-11-26", 2],
      ["2026-12-04", 1],
      ["2026-12-05", 1],
      ["2026-12-12", 1],
      ["2026-12-17", 1],
    ]);
    expect(page.rows.map((row) => row.name)).not.toContain("Christmas in July");
    expect(page.answers.map((entry) => entry.question)).toEqual([
      "How many holiday events are in Buffalo in November 2026?",
      "How many holiday events are in Buffalo this December?",
      "Are there free holiday events in Buffalo?",
    ]);
  });

  it("puts the hub and indexable themes in the sitemap, dated by first sight", () => {
    const seen = (item: PublishedEvent) =>
      item.id === "pops"
        ? "2026-10-29T00:00:00.000Z"
        : "2026-10-01T00:00:00.000Z";
    expect(indexableHolidayPages(EVENTS, TODAY, seen)).toEqual([
      { path: "/events/holidays", lastModified: "2026-10-29T00:00:00.000Z" },
      {
        path: "/events/holidays/thanksgiving",
        lastModified: "2026-10-01T00:00:00.000Z",
      },
      {
        path: "/events/holidays/nutcracker-and-holiday-shows",
        lastModified: "2026-10-29T00:00:00.000Z",
      },
    ]);
    expect(indexableHolidayPages(EVENTS.slice(0, 2), TODAY)).toEqual([]);
  });

  it("names the town only when the venue name lacks it", () => {
    expect(
      venueAndTown(
        event("zoo", "Breakfast with Santa", "2026-12-12", {
          venue: "Buffalo Zoo, 300 Parkside Ave, NY 14214",
          place: {
            ...base.place!,
            label: "Buffalo Zoo, 300 Parkside Ave, NY 14214",
          },
        }),
      ),
    ).toBe("Buffalo Zoo");
  });

  it("never shares an id with the holidays route", () => {
    expect(getPublicEvents().some((item) => item.id === "holidays")).toBe(
      false,
    );
  });
});
