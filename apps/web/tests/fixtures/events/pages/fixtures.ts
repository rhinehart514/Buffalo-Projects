import { readFileSync } from "node:fs";
import { join } from "node:path";

import { EVENT_FEEDS, EventFeedSchema, type EventFeed } from "@/events/feeds";
import type { EventSourceRecord } from "@/events/schema";

import { htmlToMarkdown } from "@/services/pageText";

/**
 * Real event pages captured on 2026-09-25, with the events a careful reader
 * finds on each, labeled by hand. The page reader is scored against these
 * (pageEvents.test.ts, scripts/page-events-eval.ts); Jev's answers are
 * recorded in recordings/ in the decision-cache format.
 */
export const PAGE_FIXTURE_DIR = join(
  process.cwd(),
  "tests",
  "fixtures",
  "events",
  "pages",
);

export const PAGE_RECORDINGS_DIR = join(PAGE_FIXTURE_DIR, "recordings");

/** The day the pages were captured; relative dates resolve from here. */
export const PAGE_FIXTURE_NOW = new Date("2026-09-25T12:00:00Z");

export interface ExpectedPageEvent {
  name: string;
  date: string;
  start: string | null;
  end: string | null;
  /** Text the published venue must contain; null when the page names none. */
  venue: string | null;
}

export interface PageFixture {
  id: string;
  file: string;
  feed: EventFeed;
  expected: ExpectedPageEvent[];
}

function pageFeed(
  id: string,
  organization: string,
  url: string,
  hosts: string[],
) {
  return EventFeedSchema.parse({
    id,
    organization,
    format: "page",
    url,
    allowedHosts: hosts,
    scope: "wny-or-online",
    relevance: "all",
    defaults: { eventFamily: organization, type: "", audience: "" },
  });
}

const erieFeed = EVENT_FEEDS.find(
  (feed) => feed.id === "page-erie-county-business-events",
)!;

/** The monthly clinics' dates inside the 90-day window from Sept 25. */
function clinic(
  name: string,
  dates: string[],
  start: string,
  end: string,
  venue: string,
): ExpectedPageEvent[] {
  return dates.map((date) => ({ name, date, start, end, venue }));
}

function claro(date: string, court: boolean): ExpectedPageEvent {
  return court
    ? {
        name: "CLARO",
        date,
        start: "10:00",
        end: "12:00",
        venue: "The Buffalo City Court, 7th Floor",
      }
    : {
        name: "CLARO",
        date,
        start: "16:00",
        end: "19:00",
        venue: "The Frank E. Merriweather, Jr. Library",
      };
}

export const PAGE_FIXTURES: PageFixture[] = [
  {
    // Custom CMS. Four monthly clinics; a fellowship and an 8-week course
    // (skipped: multi-week programs); four articles.
    id: "erie-county",
    file: "erie-county.html",
    feed: erieFeed,
    expected: [
      ...clinic(
        "Business Law Advice at the Exchange at Beverly Gray",
        ["2026-10-21", "2026-11-18", "2026-12-16"],
        "15:00",
        "18:00",
        "334 East Utica Street",
      ),
      ...clinic(
        "Business Law Advice at the Women Business Center at Canisius University",
        ["2026-10-14", "2026-11-11", "2026-12-09"],
        "10:00",
        "12:00",
        "Science Hall @ Canisius College",
      ),
      ...clinic(
        "Business Law Advice at WEDI",
        ["2026-10-06", "2026-11-03", "2026-12-01"],
        "12:00",
        "14:00",
        "West Side Bazaar",
      ),
      ...clinic(
        "Virtual Business Law Advice",
        ["2026-10-07", "2026-11-04", "2026-12-02"],
        "10:00",
        "15:00",
        "Virtual Clinic",
      ),
    ],
  },
  {
    // Fission CMS event detail page: one event.
    id: "wnyventure",
    file: "wnyventure-forum.html",
    feed: pageFeed(
      "page-wnyventure",
      "WNY Venture Association",
      "https://www.wnyventure.com/event/100079/wnyva-company-presentation-forum-november-4-2026",
      ["www.wnyventure.com"],
    ),
    expected: [
      {
        name: "WNYVA Company Presentation Forum - November 4, 2026",
        date: "2026-11-04",
        start: "08:00",
        end: "09:30",
        venue: "701 Ellicott St.",
      },
    ],
  },
  {
    // Wix: dates and times styled as headings; recordings of past talks.
    id: "land-conservancy",
    file: "land-conservancy-wix.html",
    feed: pageFeed(
      "page-land-conservancy",
      "Western New York Land Conservancy",
      "https://www.wnylc.org/events",
      ["www.wnylc.org"],
    ),
    expected: [
      {
        name: "Fall Yoga and Hike",
        date: "2026-10-03",
        start: "10:00",
        end: "12:30",
        venue: "Kenneglenn Scenic and Nature Preserve",
      },
      {
        name: "Janet Gallogly Allegany Wildlands Hike",
        date: "2026-10-03",
        start: "10:00",
        end: "12:00",
        venue: "Janet Gallogly Allegany Wildlands",
      },
    ],
  },
  {
    // WordPress (The Events Calendar cards): the date sits above each
    // title. The 8-week SCOPE program is skipped.
    id: "launchny",
    file: "launchny-wordpress.html",
    feed: pageFeed(
      "page-launchny",
      "Launch NY",
      "https://www.launchny.org/events",
      ["www.launchny.org", "launchny.org"],
    ),
    expected: [
      ["6th Annual Defense & Government Contracting Forum", "2026-10-13"],
      ["Making Your Financials Work for You", "2026-10-21"],
      ["New York State Innovation Summit", "2026-10-27"],
      ["Launch NY Investor Connect", "2026-10-27"],
      ["Buffalo, NY | CEO Roundtable with Hakim Weatherspoon", "2026-10-27"],
      ["Founders & Investors Celebration Reception", "2026-10-27"],
    ].map(([name, date]) => ({
      name: name!,
      date: date!,
      start: null,
      end: null,
      venue: null,
    })),
  },
  {
    // Squarespace event list, first 14 listings.
    id: "wnylc-squarespace",
    file: "wnylc-squarespace.html",
    feed: pageFeed(
      "page-wnylc",
      "Western New York Law Center",
      "https://www.wnylc.com/news-events",
      ["www.wnylc.com"],
    ),
    expected: [
      claro("2026-09-25", true),
      claro("2026-09-29", false),
      {
        name: "Gerard Place Outreach",
        date: "2026-09-30",
        start: "15:00",
        end: "16:00",
        venue: "Gerard Place",
      },
      claro("2026-10-02", true),
      {
        name: "Small Business Legal Clinic",
        date: "2026-10-06",
        start: "12:00",
        end: "14:00",
        venue: "WEDI",
      },
      claro("2026-10-06", false),
      claro("2026-10-09", true),
      claro("2026-10-13", false),
      claro("2026-10-16", true),
      claro("2026-10-20", false),
      {
        name: "Small Business Legal Clinic",
        date: "2026-10-21",
        start: "15:00",
        end: "18:00",
        venue: "The Exchange at Beverly Gray",
      },
      claro("2026-10-23", true),
      claro("2026-10-27", false),
    ],
  },
  {
    // Duda: two signature events described with no dates. Nothing to publish.
    id: "wny-womens-foundation",
    file: "wny-womens-foundation.html",
    feed: pageFeed(
      "page-wnywf",
      "WNY Women's Foundation",
      "https://www.wnywomensfoundation.org/events",
      ["www.wnywomensfoundation.org"],
    ),
    expected: [],
  },
];

export function fixtureMarkdown(fixture: PageFixture): string {
  return htmlToMarkdown(
    readFileSync(join(PAGE_FIXTURE_DIR, fixture.file), "utf8"),
    fixture.feed.url,
  );
}

function hourLabel(value: string): string {
  const [hours = 0, minutes = 0] = value.split(":").map(Number);
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${String(minutes).padStart(2, "0")} ${hours < 12 ? "AM" : "PM"}`;
}

export interface PageFixtureScore {
  expected: number;
  found: number;
  timeCorrect: number;
  venueExpected: number;
  venueCorrect: number;
  /** Published records that match no labeled event. */
  extra: string[];
  missing: string[];
  wrong: string[];
}

/** Scores published records against the hand labels, field by field. */
export function scorePageFixture(
  fixture: PageFixture,
  records: readonly EventSourceRecord[],
): PageFixtureScore {
  const score: PageFixtureScore = {
    expected: fixture.expected.length,
    found: 0,
    timeCorrect: 0,
    venueExpected: 0,
    venueCorrect: 0,
    extra: [],
    missing: [],
    wrong: [],
  };
  const matched = new Set<EventSourceRecord>();
  for (const event of fixture.expected) {
    const record = records.find(
      (candidate) =>
        !matched.has(candidate) &&
        candidate.name === event.name &&
        candidate.startDate === event.date,
    );
    if (!record) {
      score.missing.push(`${event.name} ${event.date}`);
      continue;
    }
    matched.add(record);
    score.found += 1;
    const times = event.start
      ? ` ${hourLabel(event.start)}${event.end ? ` to ${hourLabel(event.end)}` : ""}`
      : "";
    if (record.dateOrCadence === `${event.date}${times}`) {
      score.timeCorrect += 1;
    } else {
      score.wrong.push(
        `${event.name} ${event.date}: time "${record.dateOrCadence}"`,
      );
    }
    if (event.venue !== null) {
      score.venueExpected += 1;
      if (record.venue.includes(event.venue)) {
        score.venueCorrect += 1;
      } else {
        score.wrong.push(
          `${event.name} ${event.date}: venue "${record.venue}"`,
        );
      }
    }
  }
  score.extra = records
    .filter((record) => !matched.has(record))
    .map((record) => `${record.name} ${record.startDate}`);
  return score;
}
