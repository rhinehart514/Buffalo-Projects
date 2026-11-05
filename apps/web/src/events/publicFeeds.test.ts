import "@/jobs/collectors/testRobots";
import { describe, expect, it } from "vitest";

import type { CollectorFetcher } from "@/jobs/collectors/types";

import { admissionFromCost, wallDateOrCadence } from "./feedRecords";
import { EVENT_FEEDS, type EventFeed } from "./feeds";
import { parseIcsFeed } from "./ics";
import {
  libCalDayUrl,
  parseLibCalEvents,
  type LibCalEventInput,
} from "./libcal";
import { parseSheasPerformances } from "./sheas";
import { readEventFeed } from "./sourceReader";
import {
  parseTribeEvents,
  tribeFirstPageUrl,
  type TribeEventInput,
} from "./tribe";

// 8 AM in Buffalo on Friday, October 23, 2026.
const NOW = new Date("2026-10-23T12:00:00Z");

function feed(id: string): EventFeed {
  const found = EVENT_FEEDS.find((candidate) => candidate.id === id);
  if (!found) {
    throw new Error(`missing feed ${id}`);
  }
  return found;
}

/** Shapes trimmed from the live APIs on 2026-10-23. */
function tribeEvent(overrides: Partial<TribeEventInput>): TribeEventInput {
  return {
    id: 51529,
    url: "https://bpo.org/event/glidden-plays-bruch/2026-10-24/",
    title: "Glidden Plays Bruch",
    start_date: "2026-10-24 19:30:00",
    end_date: "2026-10-24 19:30:00",
    utc_start_date: "2026-10-24 23:30:00",
    utc_end_date: "2026-10-24 23:30:00",
    all_day: false,
    timezone: "America/New_York",
    cost: "",
    excerpt: "<p>Associate concertmaster Amy Glidden joins JoAnn Falletta.</p>",
    categories: [{ name: "2026-27 Season" }],
    venue: {
      venue: "Kleinhans Music Hall",
      address: "3 Symphony Circle",
      city: "Buffalo",
      state: "NY",
      zip: "14201",
    },
    ...overrides,
  };
}

function libCalEvent(overrides: Partial<LibCalEventInput>): LibCalEventInput {
  return {
    id: 17700001,
    title: "Toddler Time",
    url: "https://buffalolib.libcal.com/event/17700001",
    startdt: "2026-10-27 10:30:00",
    enddt: "2026-10-27 11:15:00",
    all_day: false,
    campus: "Kenmore Branch",
    location: "Children's Room",
    online_event: false,
    registration_cost: "",
    shortdesc: "Songs, crafts, and stories for little ones.",
    categories_arr: [{ cat_id: 41826, name: "Storytime" }],
    audiences: [
      { id: 1, name: "Toddler" },
      { id: 2, name: "Preschool" },
    ],
    ...overrides,
  };
}

describe("The Events Calendar (tribe) reader", () => {
  const bpo = feed("tribe-bpo");

  it("reads local wall times, the venue's address, and no end it never stated", () => {
    const result = parseTribeEvents(
      [{ events: [tribeEvent({})], total: 1 }],
      bpo,
      NOW,
    );
    expect(result.records).toEqual([
      expect.objectContaining({
        id: "glidden-plays-bruch-2026-10-24",
        name: "Glidden Plays Bruch",
        dateOrCadence: "2026-10-24 7:30 PM",
        venue: "Kleinhans Music Hall, 3 Symphony Circle, Buffalo, NY 14201",
        host: "Buffalo Philharmonic Orchestra",
        type: "orchestra concert",
        sourceUrl: "https://bpo.org/event/glidden-plays-bruch/2026-10-24/",
        feedId: "tribe-bpo",
      }),
    ]);
    expect(result.records[0]?.admission).toBeUndefined();
  });

  it("decodes titles, states free only when the cost says so, and skips past, cancelled, and off-site events", () => {
    const result = parseTribeEvents(
      [
        {
          events: [
            tribeEvent({
              id: 1,
              title: "Vaughan Williams &#038; Double Bass",
              cost: "Free",
            }),
            tribeEvent({ id: 2, title: "Spooktacular", cost: "$25 – $65" }),
            tribeEvent({ id: 3, start_date: "2026-10-01 19:30:00" }),
            tribeEvent({ id: 4, title: "CANCELLED: Pops Night" }),
            tribeEvent({
              id: 5,
              title: "Touring Date",
              venue: {
                venue: "Carnegie Hall",
                address: "881 7th Ave",
                city: "New York",
                state: "NY",
                zip: "10019",
              },
            }),
          ],
        },
      ],
      bpo,
      NOW,
    );
    expect(
      result.records.map((record) => [record.name, record.admission]),
    ).toEqual([
      ["Vaughan Williams & Double Bass", "free"],
      ["Spooktacular", "paid"],
    ]);
    expect(result).toMatchObject({
      pastCount: 1,
      cancelledCount: 1,
      outOfScopeCount: 1,
    });
  });

  it("uses a single-venue museum's own address when its calendar names none", () => {
    const explore = feed("tribe-explore-and-more");
    const result = parseTribeEvents(
      [
        {
          events: [
            tribeEvent({
              title: "Halloween Spooktacular 2026",
              url: "https://exploreandmore.org/event/halloween-spooktacular-2026/2026-10-24/",
              all_day: true,
              start_date: "2026-10-24 00:00:00",
              end_date: "2026-10-24 23:59:59",
              venue: [],
            }),
          ],
        },
      ],
      explore,
      NOW,
    );
    expect(result.records[0]).toMatchObject({
      dateOrCadence: "2026-10-24",
      venue:
        "Explore & More Children's Museum, 130 Main Street, Buffalo, NY 14202",
    });
  });

  it("asks for the feed's window, except where robots.txt forbids query strings", () => {
    expect(tribeFirstPageUrl(bpo, NOW)).toBe(
      "https://bpo.org/wp-json/tribe/events/v1/events?start_date=2026-10-23&end_date=2027-01-21+23%3A59%3A59&per_page=50",
    );
    expect(tribeFirstPageUrl(feed("tribe-buffalo-history-museum"), NOW)).toBe(
      "https://buffalohistory.org/wp-json/tribe/events/v1/events",
    );
  });
});

describe("LibCal day-list reader", () => {
  const library = feed("libcal-buffalo-erie-library");

  it("reads branch, library category, and audience, once per event across days", () => {
    const result = parseLibCalEvents(
      [
        { total_results: 1, results: [libCalEvent({})] },
        { total_results: 1, results: [libCalEvent({})] },
      ],
      library,
      NOW,
    );
    expect(result.records).toEqual([
      expect.objectContaining({
        id: "toddler-time-2026-10-27",
        dateOrCadence: "2026-10-27 10:30 AM to 11:15 AM",
        venue: "Kenmore Branch",
        type: "library storytime",
        audience: "toddlers, preschoolers",
        sourceUrl: "https://buffalolib.libcal.com/event/17700001",
      }),
    ]);
    expect(result.listingText.get("toddler-time-2026-10-27")).toContain(
      "Storytime",
    );
  });

  it("drops cancellations and multi-day drives that started before today", () => {
    const result = parseLibCalEvents(
      [
        {
          total_results: 2,
          results: [
            libCalEvent({
              id: 2,
              title: "Cancelled today - Visit with Meatball!",
            }),
            libCalEvent({
              id: 3,
              title: "Help Fill the Pantry!",
              startdt: "2026-10-01 11:00:00",
              enddt: "2026-10-31 15:00:00",
            }),
          ],
        },
      ],
      library,
      NOW,
    );
    expect(result.records).toEqual([]);
    expect(result).toMatchObject({ cancelledCount: 1, pastCount: 1 });
  });

  it("asks for one day at a time with LibCal's page size", () => {
    expect(libCalDayUrl(library, "2026-10-27", 2)).toBe(
      "https://buffalolib.libcal.com/ajax/calendar/list?c=12898&date=2026-10-27&perpage=100&page=2",
    );
  });
});

describe("Shea's performances reader", () => {
  const sheas = feed("sheas-performing-arts");

  it("lists each public performance, never school-day matinees", () => {
    const result = parseSheasPerformances(
      JSON.stringify([
        {
          link: "https://www.sheas.org/performances/wicked/",
          title: { rendered: "Wicked" },
          class_list: ["performance_type-broadway", "performance_type-musical"],
          theatre: { value: "buffalo", label: "Shea's Buffalo" },
          performances: [
            {
              performance_date: "11/04/2026",
              performance_times: [
                { performance_time: "1:00 pm", on_school_time: true },
                { performance_time: "2:00 pm", on_school_time: false },
                { performance_time: "7:30 pm", on_school_time: false },
              ],
            },
            {
              performance_date: "10/01/2026",
              performance_times: [{ performance_time: "7:30 pm" }],
            },
          ],
        },
        {
          link: "https://www.sheas.org/performances/tba/",
          title: { rendered: "Coming Soon" },
          class_list: [],
          theatre: null,
        },
      ]),
      sheas,
      NOW,
    );
    expect(
      result.records.map((record) => [
        record.id,
        record.dateOrCadence,
        record.type,
        record.venue,
      ]),
    ).toEqual([
      [
        "wicked-2026-11-04",
        "2026-11-04 2:00 PM",
        "Broadway musical",
        "Shea's Buffalo, Buffalo, NY",
      ],
      [
        "wicked-2026-11-04-19-30",
        "2026-11-04 7:30 PM",
        "Broadway musical",
        "Shea's Buffalo, Buffalo, NY",
      ],
    ]);
    expect(result.pastCount).toBe(1);
  });

  it("rejects what it cannot read and falls back for untyped shows", () => {
    interface ShowFixture {
      link?: string;
      title?: { rendered: string };
      class_list?: string[];
      theatre?: { label: string } | null;
      performances?: Array<{
        performance_date: string;
        performance_times: Array<{ performance_time: string }>;
      }> | null;
    }
    const show = (overrides: ShowFixture) => ({
      link: "https://www.sheas.org/performances/show/",
      title: { rendered: "Show" },
      class_list: [],
      theatre: { label: "Shea's 710 Theatre" },
      performances: [
        {
          performance_date: "11/05/2026",
          performance_times: [{ performance_time: "8 pm" }],
        },
      ],
      ...overrides,
    });
    const result = parseSheasPerformances(
      JSON.stringify([
        { title: "no link" },
        show({
          link: "https://elsewhere.example/show/",
          title: { rendered: "Away" },
        }),
        show({
          title: { rendered: "Bad Date" },
          performances: [{ performance_date: "soon", performance_times: [] }],
        }),
        show({
          title: { rendered: "Free Film" },
          class_list: ["post-1", "performance_type-free-film-series"],
          theatre: null,
          performances: [
            {
              performance_date: "11/06/2026",
              performance_times: [{ performance_time: "TBA" }],
            },
          ],
        }),
        show({
          title: { rendered: "Mystery" },
          class_list: ["performance_type-other"],
        }),
        show({ title: { rendered: "No Dates" }, performances: null }),
      ]),
      sheas,
      NOW,
    );
    expect(result.rejected).toHaveLength(3);
    expect(
      result.records.map((record) => [
        record.name,
        record.dateOrCadence,
        record.type,
        record.venue,
      ]),
    ).toEqual([
      ["Free Film", "2026-11-06", "film screening", ""],
      [
        "Mystery",
        "2026-11-05 8:00 PM",
        sheas.defaults.type,
        "Shea's 710 Theatre, Buffalo, NY",
      ],
    ]);
  });

  it("refuses a response that is not a list", () => {
    expect(() => parseSheasPerformances("{}", sheas, NOW)).toThrow(
      "not a list of performances",
    );
  });
});

describe("25Live (Trumba) calendar", () => {
  const buffaloState = feed("25live-buffalo-state");
  const event = (uid: number, start: string, summary = "Open Skating") =>
    [
      "BEGIN:VEVENT",
      `SUMMARY:${summary}`,
      "LOCATION:Ice Arena",
      `DTSTART;TZID=America/New_York:${start}`,
      `UID:http://uid.trumba.com/event/${uid}`,
      `X-TRUMBA-LINK:https://suny.buffalostate.edu/events?trumbaEmbed=view%3Devent%26eventid%3D${uid}`,
      "END:VEVENT",
    ].join("\r\n");
  const calendar = (events: string[]) =>
    ["BEGIN:VCALENDAR", "VERSION:2.0", ...events, "END:VCALENDAR"].join("\r\n");

  it("links each event to its own page on the college's site", () => {
    const result = parseIcsFeed(
      calendar([event(1, "20261102T100000")]),
      buffaloState,
      NOW,
    );
    expect(result.records[0]).toMatchObject({
      sourceUrl:
        "https://suny.buffalostate.edu/events?trumbaEmbed=view%3Devent%26eventid%3D1",
      dateOrCadence: "2026-11-02 10:00 AM",
      venue: "Ice Arena",
    });
  });

  it("accepts a capped export that still runs past the horizon, and refuses one that stops short", () => {
    const capped = { ...buffaloState, maxEvents: 2 };
    const complete = parseIcsFeed(
      calendar([event(1, "20261102T100000"), event(2, "20280101T100000")]),
      capped,
      NOW,
    );
    expect(complete.records.map((record) => record.startDate)).toEqual([
      "2026-11-02",
    ]);
    expect(() =>
      parseIcsFeed(
        calendar([event(1, "20261102T100000"), event(2, "20261103T100000")]),
        capped,
        NOW,
      ),
    ).toThrow(/may be truncated/);
  });
});

describe("paced multi-page reads", () => {
  function fetcherFor(bodies: Map<string, unknown>) {
    const requested: string[] = [];
    const fetcher: CollectorFetcher = async (input) => {
      requested.push(input);
      const body = bodies.get(input);
      return body === undefined
        ? new Response("missing", { status: 404 })
        : new Response(JSON.stringify(body), { status: 200 });
    };
    return { fetcher, requested };
  }

  it("follows Events Calendar pages and waits the crawl delay between them", async () => {
    const explore = feed("tribe-explore-and-more");
    const first = tribeFirstPageUrl(explore, NOW);
    const second =
      "https://exploreandmore.org/wp-json/tribe/events/v1/events?page=2";
    const { fetcher, requested } = fetcherFor(
      new Map<string, unknown>([
        [
          first,
          {
            events: [
              tribeEvent({
                id: 1,
                url: "https://exploreandmore.org/event/a/",
                title: "A",
              }),
            ],
            next_rest_url: second,
          },
        ],
        [
          second,
          {
            events: [
              tribeEvent({
                id: 2,
                url: "https://exploreandmore.org/event/b/",
                title: "B",
              }),
            ],
          },
        ],
      ]),
    );
    const waits: number[] = [];
    const { result } = await readEventFeed(explore, {
      now: NOW,
      fetcher,
      sleep: async (ms) => {
        waits.push(ms);
      },
    });
    expect(requested).toEqual([first, second]);
    expect(waits).toEqual([10_000]);
    expect(result.records.map((record) => record.name)).toEqual(["A", "B"]);
  });

  it("reads LibCal one day at a time, every page of a busy day", async () => {
    const library = { ...feed("libcal-buffalo-erie-library"), horizonDays: 2 };
    const many = Array.from({ length: 100 }, (_, index) =>
      libCalEvent({
        id: 100 + index,
        title: `Program ${index}`,
        url: `https://buffalolib.libcal.com/event/${100 + index}`,
        startdt: "2026-10-23 13:00:00",
        enddt: "",
      }),
    );
    const { fetcher, requested } = fetcherFor(
      new Map<string, unknown>([
        [
          libCalDayUrl(library, "2026-10-23", 1),
          { total_results: 101, results: many },
        ],
        [
          libCalDayUrl(library, "2026-10-23", 2),
          {
            total_results: 101,
            results: [
              libCalEvent({
                id: 999,
                title: "Last one",
                url: "https://buffalolib.libcal.com/event/999",
                startdt: "2026-10-23 18:00:00",
              }),
            ],
          },
        ],
        [
          libCalDayUrl(library, "2026-10-24", 1),
          { total_results: 0, results: [] },
        ],
      ]),
    );
    const waits: number[] = [];
    const { result } = await readEventFeed(library, {
      now: NOW,
      fetcher,
      sleep: async (ms) => {
        waits.push(ms);
      },
    });
    expect(requested).toHaveLength(3);
    expect(waits).toEqual([10_000, 10_000]);
    expect(result.records).toHaveLength(101);
  });
});

describe("stated facts", () => {
  it("reads a price as free or paid only when it is unambiguous", () => {
    expect(admissionFromCost("Free")).toBe("free");
    expect(admissionFromCost("$0")).toBe("free");
    expect(admissionFromCost("$15")).toBe("paid");
    expect(admissionFromCost("Free – $20")).toBeUndefined();
    expect(admissionFromCost("Donations welcome")).toBeUndefined();
    expect(admissionFromCost("")).toBeUndefined();
  });

  it("states an end only when the source gave one after the start", () => {
    const start = { date: "2026-10-24", time: "19:30" };
    expect(wallDateOrCadence(start, start)).toBe("2026-10-24 7:30 PM");
    expect(
      wallDateOrCadence(start, { date: "2026-10-24", time: "21:00" }),
    ).toBe("2026-10-24 7:30 PM to 9:00 PM");
    expect(
      wallDateOrCadence(
        { date: "2026-11-27", time: null },
        { date: "2026-11-29", time: null },
      ),
    ).toBe("2026-11-27 to 2026-11-29");
  });
});
