import { describe, expect, it } from "vitest";

import {
  buildSeriesPage,
  buildVenuePage,
  buildWeekendPage,
  dateRangeLabel,
  eventPlaceBrowseLinks,
  indexableEventHubPages,
  seriesPageTitle,
  venuePageTitle,
  weekendEvents,
  weekendRange,
} from "./hubPages";
import { getPublicEvents } from "./publicIndex";
import type { PublishedEvent } from "./schema";
import { findSeries } from "./series";
import { buildTopicPage } from "./topicPages";
import { findEventTopic } from "./topics";
import { findVenue, listEventVenues, venueForEvent } from "./venuePages";

import { TITLE_LIMIT } from "@/lib/searchSnippet";

const base = getPublicEvents()[0]!;
const noHosts = () => null;

function event(
  id: string,
  date: string,
  overrides: Partial<PublishedEvent> = {},
): PublishedEvent {
  return {
    ...base,
    id,
    name: "Mean Girls",
    host: "Shea's Performing Arts Center",
    organization: {
      id: "organization:sheas",
      name: "Shea's Performing Arts Center",
    } as PublishedEvent["organization"],
    type: "musical",
    audience: "general public",
    relevance: undefined,
    admission: undefined,
    dateOrCadence: `${date} 7:30 PM`,
    occurrenceDates: [date],
    rangeEndDate: null,
    venue: "Shea's Buffalo, 646 Main Street, Buffalo, NY 14202",
    place: {
      id: "place:sheas",
      label: "Shea's Buffalo, 646 Main Street, Buffalo, NY 14202",
    },
    checkedAt: "2026-10-30T11:00:00.000Z",
    ...overrides,
  };
}

describe("this weekend", () => {
  it("is the coming Friday to Sunday from Monday to Thursday", () => {
    // 2026-10-26 is a Monday; 2026-10-29 a Thursday.
    for (const today of ["2026-10-26", "2026-10-29"]) {
      expect(weekendRange(today)).toEqual({
        friday: "2026-10-30",
        sunday: "2026-11-01",
        from: "2026-10-30",
      });
    }
  });

  it("is the weekend under way from Friday to Sunday, listed from today", () => {
    expect(weekendRange("2026-10-30")).toEqual({
      friday: "2026-10-30",
      sunday: "2026-11-01",
      from: "2026-10-30",
    });
    expect(weekendRange("2026-10-31")).toEqual({
      friday: "2026-10-30",
      sunday: "2026-11-01",
      from: "2026-10-31",
    });
    expect(weekendRange("2026-11-01")).toEqual({
      friday: "2026-10-30",
      sunday: "2026-11-01",
      from: "2026-11-01",
    });
  });

  it("lists events inside the window and a running exhibit on its first open day", () => {
    const events = [
      event("thu", "2026-10-29"),
      event("sat", "2026-10-31"),
      event("mon", "2026-11-02"),
      event("exhibit", "2026-10-01", {
        name: "Fall Exhibit",
        dateOrCadence: "2026-10-01 to 2026-12-01",
        rangeEndDate: "2026-12-01",
      }),
    ];
    expect(
      weekendEvents(events, "2026-10-28").map(({ event: e, date }) => [
        e.id,
        date,
      ]),
    ).toEqual([
      ["exhibit", "2026-10-30"],
      ["sat", "2026-10-31"],
    ]);
  });

  it("titles the page with its dates within 60 characters", () => {
    const page = buildWeekendPage(
      [event("sat", "2026-10-31", { admission: "free" })],
      "2026-10-28",
      "2026-10-28T11:00:00.000Z",
      noHosts,
    );
    expect(page.heading).toBe(
      "Things to Do in Buffalo This Weekend (Oct 30–Nov 1)",
    );
    expect(page.title.length).toBeLessThanOrEqual(TITLE_LIMIT);
    expect(page.indexable).toBe(false);
    expect(page.groups.map((group) => group.label)).toEqual([
      "Saturday, October 31",
    ]);
    expect(page.answers.map((entry) => entry.question)).toEqual([
      "What is there to do in Buffalo this weekend?",
      "Are there free events in Buffalo this weekend?",
    ]);
  });

  it("does not say 'from Sunday to Sunday' on the last day of the weekend", () => {
    const page = buildWeekendPage(
      [event("sun", "2026-11-01")],
      "2026-11-01",
      "2026-11-01T11:00:00.000Z",
      noHosts,
    );
    const answer = page.answers[0]!.answer;
    expect(answer).toContain(" on Sunday, November 1,");
    expect(answer).not.toMatch(/from Sunday.*to Sunday/);
  });

  it("labels date ranges within and across months", () => {
    expect(dateRangeLabel("2026-11-06", "2026-11-08")).toBe("Nov 6–8");
    expect(dateRangeLabel("2026-10-30", "2026-11-01")).toBe("Oct 30–Nov 1");
  });
});

const run = [
  event("mean-girls-2026-11-03", "2026-11-03"),
  event("mean-girls-2026-11-04", "2026-11-04"),
  event("mean-girls-2026-11-05", "2026-11-05"),
  event("frozen-2026-11-06", "2026-11-06", { name: "Frozen" }),
  event("frozen-2026-11-07", "2026-11-07", { name: "Frozen" }),
];
const today = "2026-10-30";

describe("series pages", () => {
  it("answers when, where, and who from the listings", () => {
    const series = findSeries("mean-girls", run, today)!;
    const page = buildSeriesPage(series, run, today, [], noHosts);
    expect(page.title).toBe("Mean Girls at Shea's Buffalo: 3 upcoming dates");
    expect(page.places).toEqual([
      {
        name: "Shea's Buffalo",
        address: "646 Main Street, Buffalo, NY 14202",
        path: "/events/venue/shea-s-buffalo",
      },
    ]);
    expect(page.answers[0]).toEqual({
      question: "When is the next Mean Girls?",
      answer:
        "Tuesday, November 3, 7:30 PM, at Shea's Buffalo. 2 more dates are listed after that, through November 5, 2026.",
    });
    expect(page.rows.map((row) => row.id)).toEqual([
      "mean-girls-2026-11-03:2026-11-03",
      "mean-girls-2026-11-04:2026-11-04",
      "mean-girls-2026-11-05:2026-11-05",
    ]);
    expect(page.events).toHaveLength(3);
    expect(page.events[0]).toMatchObject({
      "@type": "Event",
      "@id": "https://buffaloprojects.com/events/mean-girls-2026-11-03#event",
    });
  });

  it("keeps long titles within 60 characters", () => {
    const long = "A Very Long Program Name That Goes On And On For Days";
    expect(
      seriesPageTitle(long, 12, "Kleinhans Music Hall").length,
    ).toBeLessThanOrEqual(TITLE_LIMIT);
  });
});

describe("venue pages", () => {
  it("groups a venue by its name and keeps the stated address", () => {
    const venues = listEventVenues(run, today);
    expect(venues).toHaveLength(1);
    expect(venues[0]).toMatchObject({
      slug: "shea-s-buffalo",
      name: "Shea's Buffalo",
      address: "646 Main Street, Buffalo, NY 14202",
    });
    expect(venueForEvent(run[0]!, run, today)?.slug).toBe("shea-s-buffalo");
  });

  it("indexes at five upcoming events and titles with the count", () => {
    const venue = findVenue("shea-s-buffalo", run, today)!;
    const page = buildVenuePage(venue, run, today, [], noHosts);
    expect(page.indexable).toBe(true);
    expect(page.title).toBe(
      "Events at Shea's Buffalo: 5 upcoming | Buffalo Projects",
    );
    expect(page.series.map((series) => series.path)).toEqual([
      "/events/series/mean-girls",
      "/events/series/frozen",
    ]);
    const fewer = run.slice(0, 4);
    expect(
      buildVenuePage(
        findVenue("shea-s-buffalo", fewer, today)!,
        fewer,
        today,
        [],
        noHosts,
      ).indexable,
    ).toBe(false);
    expect(venuePageTitle("Shea's 710", 97)).toBe(
      "Events at Shea's 710: 97 upcoming | Buffalo Projects",
    );
  });

  it("names a known venue by its short name and official address", () => {
    const library = (id: string, label: string) =>
      event(id, "2026-11-03", {
        name: "Chess Club",
        host: "Buffalo & Erie County Public Library",
        venue: label,
        place: { id: `place:${id}`, label },
      });
    const venues = listEventVenues(
      [library("a", "Kenmore Branch"), library("b", "Kenmore Branch Library")],
      today,
    );
    expect(venues).toHaveLength(1);
    expect(venues[0]).toMatchObject({
      slug: "kenmore-library",
      name: "Kenmore Library",
      address: "160 Delaware Rd., Kenmore, NY 14217",
    });
  });

  it("never makes a page for online or placeholder venues", () => {
    const online = [1, 2, 3, 4, 5, 6].map((n) =>
      event(`webinar-${n}`, "2026-11-0" + n, {
        venue: "Online",
        place: null,
      }),
    );
    const offsite = [1, 2, 3, 4, 5, 6].map((n) =>
      event(`off-${n}`, "2026-11-0" + n, {
        venue: "Offsite",
        place: { id: "place:offsite", label: "Offsite" },
      }),
    );
    expect(listEventVenues([...online, ...offsite], today)).toEqual([]);
  });
});

describe("hub links and sitemap", () => {
  it("links a topic page to its series and venues", () => {
    const arts = findEventTopic("arts-culture")!;
    const page = buildTopicPage(arts, run, today, noHosts);
    expect(page.series.map((link) => link.path)).toEqual([
      "/events/series/mean-girls",
      "/events/series/frozen",
    ]);
    expect(page.venues.map((link) => link.path)).toEqual([
      "/events/venue/shea-s-buffalo",
    ]);
  });

  it("lists only indexable hub pages, dated by first appearance", () => {
    const pages = indexableEventHubPages(run, today, [], (e) =>
      e.id === "frozen-2026-11-07" ? "2026-10-29T12:00:00.000Z" : undefined,
    );
    expect(pages.map((page) => page.path)).toEqual([
      "/events/series/frozen",
      "/events/series/mean-girls",
      "/events/venue/shea-s-buffalo",
    ]);
    expect(pages[0]!.lastModified).toBe("2026-10-30T11:00:00.000Z");
  });
});

describe("venue and series browse links", () => {
  it("links indexable venues and series, busiest first", () => {
    expect(eventPlaceBrowseLinks(run, today)).toEqual([
      {
        href: "/events/venue/shea-s-buffalo",
        label: "Events at Shea's Buffalo",
      },
      { href: "/events/series/mean-girls", label: "Mean Girls" },
      { href: "/events/series/frozen", label: "Frozen" },
    ]);
  });

  it("leaves out venues and series too thin to index", () => {
    const thin = run
      .slice(0, 4)
      .concat(event("solo-2026-11-08", "2026-11-08", { name: "Solo Show" }));
    expect(eventPlaceBrowseLinks(thin.slice(0, 3), today)).toEqual([
      { href: "/events/series/mean-girls", label: "Mean Girls" },
    ]);
    expect(
      eventPlaceBrowseLinks(thin, today).map((link) => link.href),
    ).not.toContain("/events/series/solo-show");
  });

  it("caps each kind at the limit", () => {
    expect(eventPlaceBrowseLinks(run, today, 1)).toEqual([
      {
        href: "/events/venue/shea-s-buffalo",
        label: "Events at Shea's Buffalo",
      },
      { href: "/events/series/mean-girls", label: "Mean Girls" },
    ]);
  });
});
