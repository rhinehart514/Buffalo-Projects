/**
 * Regression tests from the 2026-10-19 events trust audit
 * (founder/trust/audit-2026-10-19.md). Every fixture under
 * __fixtures__/audit-2026-10-19 was read from the live source that day, and
 * every "ours" record below is the published record the audit found wrong.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { auditEvent, summarizeEventsAudit } from "./accuracy";
import {
  applyCuratedChecks,
  checkCuratedRecord,
  decideCuratedActions,
  groupListings,
} from "./curatedCheck";
import { dedupeEvents } from "./dedupe";
import { EVENT_FEEDS, type EventFeed } from "./feeds";
import { parseIcsFeed } from "./ics";
import { readPageEventFacts } from "./jsonLd";
import { lumaLocations } from "./luma";
import { fillMeetupVenues } from "./meetupVenues";
import { stretchBetween, writeEventWords } from "./eventTiming";
import type { FeedRun } from "./merge";
import { buildPublishedEventsSnapshot, normalizeEventRecord } from "./pipeline";
import { EventSourceRecordSchema, type EventSourceRecord } from "./schema";
import type { SourcePageRead } from "./sourcePage";
import { readEventFeed } from "./sourceReader";
import { parseSquarespaceEvents } from "./squarespace";
import { VENUE_ON_LUMA, VENUE_ON_MEETUP } from "./venues";

import type { CollectorFetcher } from "@/lib/http/collectionTypes";
import { selectTriageCases } from "@/triage/reports";

const NOW = new Date("2026-10-19T16:00:00Z");
const TODAY = "2026-10-19";
const READ_AT = "2026-10-19T16:30:00.000Z";

function fixture(name: string): string {
  return readFileSync(
    resolve(process.cwd(), "src/events/__fixtures__/audit-2026-10-19", name),
    "utf8",
  );
}

function feed(id: string): EventFeed {
  const found = EVENT_FEEDS.find((candidate) => candidate.id === id);
  if (!found) {
    throw new Error(`missing feed ${id}`);
  }
  return found;
}

/** A successful page read built from a saved page. */
function pageRead(url: string, html: string): SourcePageRead {
  return {
    outcome: "read",
    url,
    httpStatus: 200,
    readAt: READ_AT,
    events: readPageEventFacts(html),
    text: html,
  };
}

const BGS_JAM_URL = "https://www.meetup.com/buffalogamespace/events/316622976/";
const PLATTERS_URL =
  "https://www.meetup.com/buffalo-wordpress/events/316997952/";
const UNICORN_URL =
  "https://www.meetup.com/buffalo-startup-founder-101/events/316997982/";
const INFOSEC_URL = "https://www.meetup.com/infosec-716/events/315741576/";

const PAGES = new Map([
  [BGS_JAM_URL, fixture("meetup-bgsjamxxii.html")],
  [PLATTERS_URL, fixture("meetup-wp-platters.html")],
  [UNICORN_URL, fixture("meetup-founder101-online.html")],
]);

async function readSaved(url: string): Promise<SourcePageRead> {
  const html = PAGES.get(url);
  return html
    ? pageRead(url, html)
    : { outcome: "gone", url, httpStatus: 404, readAt: READ_AT };
}

// Published records the audit found wrong, copied from buffalo-events.json at
// 3280835e8 (builder-fit scores removed).
const OURS = {
  bgsJam: EventSourceRecordSchema.parse({
    id: "villa-maria-college-presents-bgsjamxxii-2026-10-23",
    name: "Villa Maria College presents BGSJamXXII",
    eventFamily: "Buffalo Game Space",
    type: "game developer meetup",
    status: "upcoming",
    dateOrCadence: "2026-10-23 7:00 PM to 7:00 PM",
    host: "Buffalo Game Space",
    venue: "",
    audience: "game developers, artists, and players",
    sourceUrl: BGS_JAM_URL,
    imagePath: null,
    imageAlt: null,
    imageSourceUrl: null,
    startDate: "2026-10-23",
    isRecurring: false,
    feedId: "meetup-buffalogamespace",
  }),
  platters: EventSourceRecordSchema.parse({
    id: "wp-buffalo-morning-coffee-meetup-at-platter-s-chocolate-fact-2026-10-28",
    name: "WP Buffalo Morning Coffee Meetup at Platter's Chocolate Factory",
    eventFamily: "Buffalo WordPress Meetup",
    type: "web developer meetup",
    status: "upcoming",
    dateOrCadence: "2026-10-28 8:00 AM to 9:00 AM",
    host: "Buffalo WordPress Meetup",
    venue: "",
    audience: "WordPress developers and site builders",
    sourceUrl: PLATTERS_URL,
    imagePath: null,
    imageAlt: null,
    imageSourceUrl: null,
    startDate: "2026-10-28",
    isRecurring: false,
    feedId: "meetup-buffalo-wordpress",
  }),
  unicorn: EventSourceRecordSchema.parse({
    id: "building-a-unicorn-with-ai-agents-from-idea-to-first-check-2026-10-19",
    name: "Building a Unicorn with AI Agents: From Idea to First Check",
    eventFamily: "Founder Institute / Meetup",
    type: "founder education meetup",
    status: "upcoming",
    dateOrCadence: "2026-10-19 1:00 PM to 3:00 PM",
    host: "Founder Institute / Startup Founder 101",
    venue: "",
    audience: "aspiring and early-stage founders",
    sourceUrl: UNICORN_URL,
    imagePath: null,
    imageAlt: null,
    imageSourceUrl: null,
    startDate: "2026-10-19",
    isRecurring: false,
    feedId: "meetup-buffalo-startup-founder-101",
  }),
  infosec: EventSourceRecordSchema.parse({
    id: "infosec-716-october-2026",
    name: "Infosec 716 October Virtual Meetup",
    eventFamily: "Infosec 716",
    type: "security meetup",
    status: "upcoming",
    dateOrCadence: "2026-10-21 6:00 PM to 8:00 PM",
    host: "Infosec 716",
    venue:
      "Online and Bit Haven at Tri-Main, 2495 Main Street Suite 351 Buffalo",
    audience: "information security practitioners students and leaders",
    sourceUrl: INFOSEC_URL,
    imagePath: "/events/infosec-716-standard-2026.jpg",
    imageAlt:
      "A white lock surrounded by lightning bolts and stars on a navy background",
    imageSourceUrl:
      "https://secure.meetupstatic.com/photos/event/b/1/0/600_535262832.jpeg",
    startDate: "2026-10-21",
    isRecurring: false,
    feedId: null,
  }),
};

function erieClinic(
  overrides: Pick<
    EventSourceRecord,
    "id" | "name" | "dateOrCadence" | "venue"
  > &
    Partial<EventSourceRecord>,
): EventSourceRecord {
  return EventSourceRecordSchema.parse({
    eventFamily: "Erie County community business events",
    type: "small business support session",
    status: "upcoming",
    host: "Erie County Business Hub",
    audience: "small business owners and entrepreneurs",
    sourceUrl:
      "https://www3.erie.gov/businesshub/call-action-community-business-events",
    imagePath: null,
    imageAlt: null,
    imageSourceUrl: null,
    startDate: overrides.dateOrCadence.slice(0, 10),
    isRecurring: true,
    feedId: "page-erie-county-business-events",
    ...overrides,
  });
}

describe("1. Meetup venues come from each event page", () => {
  it("says 'Venue on Meetup' where the calendar export is silent, never blank", () => {
    const result = parseIcsFeed(
      fixture("meetup-buffalogamespace.ics"),
      feed("meetup-buffalogamespace"),
      NOW,
    );
    expect(result.records).toEqual([
      expect.objectContaining({
        sourceUrl: BGS_JAM_URL,
        venue: VENUE_ON_MEETUP,
      }),
    ]);
  });

  it("fills the venue from the page's schema.org data: in person, online, and unreadable", async () => {
    const result = {
      ...parseIcsFeed(
        fixture("meetup-buffalogamespace.ics"),
        feed("meetup-buffalogamespace"),
        NOW,
      ),
    };
    result.records = [
      ...result.records,
      { ...OURS.platters, venue: VENUE_ON_MEETUP },
      { ...OURS.unicorn, venue: VENUE_ON_MEETUP },
      {
        ...OURS.unicorn,
        id: "missing-page",
        sourceUrl:
          "https://www.meetup.com/buffalo-startup-founder-101/events/1/",
        venue: VENUE_ON_MEETUP,
      },
    ];
    const reads: string[] = [];
    const filled = await fillMeetupVenues(result, async (url) => {
      reads.push(url);
      return readSaved(url);
    });

    expect(filled.records.map((record) => record.venue)).toEqual([
      "Villa Maria College, 240 Pine Ridge Rd, Buffalo, NY",
      "Platter's Chocolate Factory, 908 Niagara Falls Blvd, North Tonawanda, NY 14120",
      "Online",
      // The page answered 404: the venue stays where the source states it.
      VENUE_ON_MEETUP,
    ]);
    expect(reads).toHaveLength(4);
  });

  it("reads venues during collection when the refresh enables page reads", async () => {
    const fetcher: CollectorFetcher = async (input) =>
      input === feed("meetup-buffalogamespace").url
        ? new Response(fixture("meetup-buffalogamespace.ics"), { status: 200 })
        : new Response("missing", { status: 404 });
    const { result } = await readEventFeed(feed("meetup-buffalogamespace"), {
      now: NOW,
      fetcher,
      enrich: { pages: readSaved },
    });
    expect(result.records[0]).toMatchObject({
      venue: "Villa Maria College, 240 Pine Ridge Rd, Buffalo, NY",
      dateOrCadence: "2026-10-23 7:00 PM to 2026-10-25 7:00 PM",
    });
  });
});

describe("2. Luma in-person events are not 'Online' because LOCATION holds a link", () => {
  it("treats a link with coordinates as in person when Luma's item list is unavailable", () => {
    const result = parseIcsFeed(
      fixture("luma-techbuffalo.ics"),
      feed("luma-techbuffalo"),
      NOW,
    );
    expect(result.records.map((record) => [record.name, record.venue])).toEqual(
      [
        ["Buffalo Build Day", VENUE_ON_LUMA],
        ["Women in Tech Meetup", VENUE_ON_LUMA],
      ],
    );
  });

  it("uses Luma's own location type and address", () => {
    const result = parseIcsFeed(
      fixture("luma-techbuffalo.ics"),
      feed("luma-techbuffalo"),
      NOW,
      {
        locations: lumaLocations([
          JSON.parse(fixture("luma-techbuffalo-items.json")),
        ]),
      },
    );
    expect(result.records.map((record) => [record.name, record.venue])).toEqual(
      [
        [
          "Buffalo Build Day",
          "Buffalo, NY (address shared with registered participants)",
        ],
        [
          "Women in Tech Meetup",
          "Delaware North, Global Headquarters, 250 Delaware Ave, Buffalo, NY 14202",
        ],
      ],
    );
    // A hidden street is not a place, so no map pin or Google Event location.
    expect(normalizeEventRecord(result.records[0]!, READ_AT).place).toBeNull();
  });

  it("calls an item Luma lists as online Online and keeps hidden-address wording", () => {
    const item = (
      id: string,
      type: string,
      geo: { mode: string; city_state: string } | null,
    ) => ({
      api_id: `calev-${id}`,
      event: {
        api_id: `evt-${id}`,
        location_type: type,
        geo_address_info: geo,
      },
    });
    const locations = lumaLocations([
      {
        entries: [
          item("webinar", "online", null),
          item("zoom", "zoom", null),
          item("hidden", "offline", {
            mode: "obfuscated",
            city_state: "Buffalo, NY",
          }),
        ],
      },
    ]);
    expect(locations.get("evt-webinar")).toEqual({
      online: true,
      venue: "Online",
    });
    expect(locations.get("calev-zoom")).toEqual({
      online: true,
      venue: "Online",
    });
    expect(locations.get("evt-hidden")).toEqual({
      online: false,
      venue: "Buffalo, NY (address shared with registered participants)",
    });
  });

  it("reads the item list during collection and survives its failure", async () => {
    const lumaFeed = feed("luma-techbuffalo");
    const items = fixture("luma-techbuffalo-items.json");
    const fetcherWith =
      (itemsOk: boolean): CollectorFetcher =>
      async (input) => {
        if (input === lumaFeed.url) {
          return new Response(fixture("luma-techbuffalo.ics"), { status: 200 });
        }
        if (input.startsWith("https://api.lu.ma/calendar/get-items")) {
          return itemsOk
            ? new Response(items, { status: 200 })
            : new Response("nope", { status: 403 });
        }
        return new Response("missing", { status: 404 });
      };
    const lumaFailures: string[] = [];
    const ok = await readEventFeed(lumaFeed, {
      now: NOW,
      fetcher: fetcherWith(true),
      enrich: { pages: readSaved, lumaFailures },
    });
    expect(ok.result.records[0]?.venue).toBe(
      "Buffalo, NY (address shared with registered participants)",
    );
    const failed = await readEventFeed(lumaFeed, {
      now: NOW,
      fetcher: fetcherWith(false),
      enrich: { pages: readSaved, lumaFailures },
    });
    expect(failed.result.records.map((record) => record.venue)).toEqual([
      VENUE_ON_LUMA,
      VENUE_ON_LUMA,
    ]);
    expect(lumaFailures).toEqual([expect.stringContaining("luma-techbuffalo")]);
  });

  it("still calls a link without coordinates online", () => {
    const text = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      "UID:evt-zoom@events.lu.ma",
      "SUMMARY:Office Hours",
      "DTSTART:20261102T160000Z",
      "DTEND:20261102T170000Z",
      "DESCRIPTION:Get up-to-date information at: https://luma.com/oh",
      "LOCATION:https://zoom.us/j/123",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    expect(
      parseIcsFeed(text, feed("luma-techbuffalo"), NOW).records[0]?.venue,
    ).toBe("Online");
  });
});

describe("3. Same time, same address merges without waiting on Jev", () => {
  it("merges the three duplicated legal clinics in the audit window", async () => {
    const wnylc = parseSquarespaceEvents(
      fixture("wnylc-clinics.html"),
      feed("squarespace-wnylc"),
      NOW,
    ).records;
    expect(wnylc.map((record) => [record.startDate, record.venue])).toEqual([
      [
        "2026-10-21",
        "The Exchange at Beverly Gray, 334 East Utica Street, Buffalo, NY 14208",
      ],
      ["2026-11-03", "WEDI, 1432 Niagara Street, Buffalo, NY 14213"],
      [
        "2026-11-18",
        "The Exchange at Beverly Gray, 334 East Utica Street, Buffalo, NY 14208",
      ],
    ]);
    const erie = [
      erieClinic({
        id: "business-law-advice-at-the-exchange-at-beverly-gray-2026-10-21",
        name: "Business Law Advice at the Exchange at Beverly Gray",
        dateOrCadence: "2026-10-21 3:00 PM to 6:00 PM",
        venue: "334 East Utica Street, Buffalo, NY 14208",
      }),
      // Carries a curated row's id (lent when the county page matched it).
      erieClinic({
        id: "wnylc-wedi-clinic-20261103",
        name: "Business Law Advice at WEDI",
        dateOrCadence: "2026-11-03 12:00 PM to 2:00 PM",
        venue: "West Side Bazaar, 1432 Niagara Street, Buffalo, NY 14213",
        host: "Western New York Law Center and WEDI",
      }),
      erieClinic({
        id: "business-law-advice-at-the-exchange-at-beverly-gray-2026-11-18",
        name: "Business Law Advice at the Exchange at Beverly Gray",
        dateOrCadence: "2026-11-18 3:00 PM to 6:00 PM",
        venue: "334 East Utica Street, Buffalo, NY 14208",
      }),
    ];

    const { records, report } = await dedupeEvents({
      records: [...erie, ...wnylc],
      feeds: EVENT_FEEDS,
      curatedIds: new Set(["wnylc-wedi-clinic-20261103"]),
      today: TODAY,
      run: null,
    });

    expect(records).toHaveLength(3);
    expect(report.merges).toHaveLength(3);
    expect(
      report.merges.every((merge) => merge.basis === "same-time-and-place"),
    ).toBe(true);
    // The clinic's own calendar wins; the curated id stays the public URL.
    expect(records.map((record) => [record.id, record.feedId])).toEqual([
      ["small-business-legal-clinic-2026-10-21", "squarespace-wnylc"],
      ["wnylc-wedi-clinic-20261103", "squarespace-wnylc"],
      ["small-business-legal-clinic-2026-11-18", "squarespace-wnylc"],
    ]);
    expect(
      summarizeEventsAudit([], [...erie, ...wnylc], TODAY).duplicatePairs,
    ).toHaveLength(3);
  });

  it("keeps two sessions at one address when their start times differ", async () => {
    const morning = erieClinic({
      id: "virtual-a",
      name: "Clinic A",
      dateOrCadence: "2026-11-11 10:00 AM to 12:00 PM",
      venue: "334 East Utica Street, Buffalo, NY 14208",
    });
    const afternoon = {
      ...morning,
      id: "clinic-b",
      feedId: "squarespace-wnylc",
      dateOrCadence: "2026-11-11 3:00 PM to 6:00 PM",
    };
    const { records } = await dedupeEvents({
      records: [morning, afternoon],
      feeds: EVENT_FEEDS,
      curatedIds: new Set(),
      today: TODAY,
      run: null,
    });
    expect(records).toHaveLength(2);
  });
});

const infosecGroup = () => {
  const infosecFeed = feed("meetup-infosec-716");
  const records = parseIcsFeed(
    fixture("meetup-infosec-716.ics"),
    infosecFeed,
    NOW,
  ).records;
  const run = (status: FeedRun["status"]): FeedRun[] => [
    {
      feedId: infosecFeed.id,
      organization: infosecFeed.organization,
      status,
      attemptedAt: READ_AT,
      observed: records.length,
      published: records.length,
      outOfScope: 0,
      cancelled: 0,
      past: 0,
      notRelevant: 0,
      awaitingReview: 0,
      awaitingClassification: 0,
      rejected: [],
      reason: null,
    },
  ];
  return {
    healthy: groupListings(
      EVENT_FEEDS,
      run("healthy"),
      new Map([[infosecFeed.id, records]]),
    ),
    retained: groupListings(
      EVENT_FEEDS,
      run("retained"),
      new Map([[infosecFeed.id, records]]),
    ),
  };
};

describe("4. Removed events stop showing; failed reads change nothing", () => {
  it("hides Infosec 716's 10/21 meetup: the page is 404 and the group lists only 11/18", () => {
    const groups = infosecGroup().healthy;
    const check = checkCuratedRecord(
      OURS.infosec,
      { outcome: "gone", url: INFOSEC_URL, httpStatus: 404, readAt: READ_AT },
      { today: TODAY, groups },
    );
    expect(check.flags.map((flag) => flag.kind)).toEqual(["gone", "unlisted"]);
    const [decided] = decideCuratedActions([check]);
    expect(decided).toMatchObject({ action: "hidden", checkedAt: null });

    const records = applyCuratedChecks([OURS.infosec], [decided!], []);
    expect(records[0]?.status).toBe("inactive");
    const snapshot = buildPublishedEventsSnapshot(records, {
      generatedAt: READ_AT,
      today: TODAY,
    });
    expect(snapshot.events).toEqual([]);
  });

  it("keeps the row on a transient failure when the group's calendar was not read fresh", () => {
    const failed: SourcePageRead = {
      outcome: "failed",
      url: INFOSEC_URL,
      httpStatus: 503,
      readAt: READ_AT,
      reason: "HTTP 503",
    };
    const check = checkCuratedRecord(OURS.infosec, failed, {
      today: TODAY,
      groups: infosecGroup().retained,
    });
    expect(check.flags.map((flag) => flag.kind)).toEqual(["fetch-failed"]);
    const [decided] = decideCuratedActions([check]);
    expect(decided?.action).toBe("kept");
    const previous = {
      ...OURS.infosec,
      sourceCheckedAt: "2026-10-18T11:00:00.000Z",
    };
    const [kept] = applyCuratedChecks([OURS.infosec], [decided!], [previous]);
    expect(kept).toMatchObject({
      status: "upcoming",
      // The last successful read stands; a failed read never sets a new time.
      sourceCheckedAt: "2026-10-18T11:00:00.000Z",
    });
  });

  it("treats many removals on one host in one run as a host failure", () => {
    const rows = [1, 2, 3, 4].map((n) => ({
      ...OURS.infosec,
      id: `row-${n}`,
      sourceUrl: `https://www.eventbrite.com/e/${n}`,
    }));
    const checks = rows.map((row, index) =>
      checkCuratedRecord(
        row,
        index < 3
          ? {
              outcome: "gone",
              url: row.sourceUrl,
              httpStatus: 404,
              readAt: READ_AT,
            }
          : pageRead(
              row.sourceUrl,
              "<html><body>Wednesday, October 21</body></html>",
            ),
        { today: TODAY, groups: [] },
      ),
    );
    const decided = decideCuratedActions(checks);
    expect(decided.map((check) => check.action)).toEqual([
      "kept",
      "kept",
      "kept",
      "kept",
    ]);
    expect(decided[0]?.heldBack).toMatch(/host failure/);
  });
});

describe("5. Multi-day events keep their full range", () => {
  it("publishes the three-day game jam as 10/23 7 PM to 10/25 7 PM", () => {
    const [jam] = parseIcsFeed(
      fixture("meetup-buffalogamespace.ics"),
      feed("meetup-buffalogamespace"),
      NOW,
    ).records;
    expect(jam?.dateOrCadence).toBe("2026-10-23 7:00 PM to 2026-10-25 7:00 PM");
    expect(normalizeEventRecord(jam!, READ_AT)).toMatchObject({
      occurrenceDates: ["2026-10-23"],
      rangeEndDate: "2026-10-25",
    });
  });

  it("keeps a late night on one date and a 24-hour event as a range", () => {
    expect(
      writeEventWords(
        stretchBetween(
          new Date("2026-10-23T23:00:00Z"),
          new Date("2026-10-24T05:00:00Z"),
        ),
      ),
    ).toBe("2026-10-23 7:00 PM to 1:00 AM");
    expect(
      writeEventWords(
        stretchBetween(
          new Date("2026-10-23T23:00:00Z"),
          new Date("2026-10-24T23:00:00Z"),
        ),
      ),
    ).toBe("2026-10-23 7:00 PM to 2026-10-24 7:00 PM");
  });

  it("reads an all-day ICS range with its exclusive end", () => {
    const text = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      "UID:jam-all-day",
      "SUMMARY:Weekend Jam",
      "DTSTART;VALUE=DATE:20261023",
      "DTEND;VALUE=DATE:20261026",
      "LOCATION:Buffalo, NY",
      "URL:https://buffalolib.libcal.com/event/1",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    expect(
      parseIcsFeed(text, feed("libcal-buffalo-erie-library"), NOW).records[0]
        ?.dateOrCadence,
    ).toBe("2026-10-23 to 2026-10-25");
  });
});

describe("6. Curated rows are re-checked and flagged, never edited", () => {
  const curatedJam = {
    ...OURS.bgsJam,
    id: "bgs-jam-curated",
    feedId: null,
    dateOrCadence: "2026-10-24 7:00 PM",
    startDate: "2026-10-24",
    venue: "Tri-Main Center, 2495 Main Street",
  };

  it("flags a date the source contradicts and records when the page answered", () => {
    const check = checkCuratedRecord(
      curatedJam,
      pageRead(BGS_JAM_URL, PAGES.get(BGS_JAM_URL)!),
      { today: TODAY, groups: [] },
    );
    expect(check.flags).toEqual([
      {
        kind: "date-mismatch",
        detail: "listed for 2026-10-24; the source says 2026-10-23",
      },
    ]);
    const [decided] = decideCuratedActions([check]);
    expect(decided).toMatchObject({ action: "kept", checkedAt: READ_AT });
    const [applied] = applyCuratedChecks([curatedJam], [decided!], []);
    // Flagged, not edited: same date and venue, plus the read time.
    expect(applied).toEqual({ ...curatedJam, sourceCheckedAt: READ_AT });
  });

  it("flags a venue the source contradicts", () => {
    const check = checkCuratedRecord(
      {
        ...curatedJam,
        dateOrCadence: "2026-10-23 7:00 PM",
        startDate: "2026-10-23",
      },
      pageRead(BGS_JAM_URL, PAGES.get(BGS_JAM_URL)!),
      { today: TODAY, groups: [] },
    );
    expect(check.flags.map((flag) => flag.kind)).toEqual(["venue-mismatch"]);
  });

  it("puts flagged rows into the triage cases", () => {
    const gone = decideCuratedActions([
      checkCuratedRecord(
        OURS.infosec,
        { outcome: "gone", url: INFOSEC_URL, httpStatus: 404, readAt: READ_AT },
        { today: TODAY, groups: [] },
      ),
    ]);
    const cases = selectTriageCases(null, {
      generatedAt: READ_AT,
      feedRuns: [],
      curatedChecks: { flagged: gone },
    });
    expect(cases).toEqual([
      expect.objectContaining({
        pipeline: "events",
        sourceId: "infosec-716-october-2026",
        collector: "curated-check",
        status: "failed",
        failureText: expect.arrayContaining([
          "gone: the source page answers HTTP 404",
        ]),
      }),
    ]);
  });
});

describe("7. The automated events audit reproduces the manual findings", () => {
  it("finds each error the manual audit found in these records", async () => {
    const results = await Promise.all(
      [OURS.bgsJam, OURS.platters, OURS.unicorn, OURS.infosec].map(
        async (event) =>
          auditEvent(event, await readSaved(event.sourceUrl), TODAY),
      ),
    );
    expect(
      results.map((result) => [
        result.id,
        result.errors.map((error) => `${error.type}:${error.severity}`),
      ]),
    ).toEqual([
      [OURS.bgsJam.id, ["wrong-end-date:material", "wrong-venue:material"]],
      [OURS.platters.id, ["wrong-venue:material"]],
      [OURS.unicorn.id, ["wrong-venue:minor"]],
      [OURS.infosec.id, ["removed:material"]],
    ]);
  });

  it("finds the fixed records exact", async () => {
    const fixed = [
      {
        ...OURS.bgsJam,
        dateOrCadence: "2026-10-23 7:00 PM to 2026-10-25 7:00 PM",
        venue: "Villa Maria College, 240 Pine Ridge Rd, Buffalo, NY",
      },
      {
        ...OURS.platters,
        venue:
          "Platter's Chocolate Factory, 908 Niagara Falls Blvd, North Tonawanda, NY 14120",
      },
      { ...OURS.unicorn, venue: "Online" },
    ];
    const results = await Promise.all(
      fixed.map(async (event) =>
        auditEvent(event, await readSaved(event.sourceUrl), TODAY),
      ),
    );
    expect(results.map((result) => result.verdict)).toEqual([
      "exact",
      "exact",
      "exact",
    ]);
  });

  it("finds the three clinic duplicates in the data published before the fix", () => {
    // As published at 3280835e8: the Squarespace venue had no street.
    const published = [
      erieClinic({
        id: "business-law-advice-at-the-exchange-at-beverly-gray-2026-10-21",
        name: "Business Law Advice at the Exchange at Beverly Gray",
        dateOrCadence: "2026-10-21 3:00 PM to 6:00 PM",
        venue: "334 East Utica Street, Buffalo, NY 14208",
      }),
      erieClinic({
        id: "wnylc-small-business-clinic-20261021",
        name: "Small Business Legal Clinic",
        dateOrCadence: "2026-10-21 3:00 PM to 6:00 PM",
        venue: "The Exchange at Beverly Gray",
        host: "Western New York Law Center",
        feedId: "squarespace-wnylc",
      }),
      erieClinic({
        id: "wnylc-wedi-clinic-20261103",
        name: "Business Law Advice at WEDI",
        dateOrCadence: "2026-11-03 12:00 PM to 2:00 PM",
        venue: "West Side Bazaar, 1432 Niagara Street, Buffalo, NY 14213",
      }),
      erieClinic({
        id: "small-business-legal-clinic-2026-11-03",
        name: "Small Business Legal Clinic",
        dateOrCadence: "2026-11-03 12:00 PM to 2:00 PM",
        venue: "WEDI",
        feedId: "squarespace-wnylc",
      }),
      erieClinic({
        id: "virtual-business-law-advice-2026-11-04",
        name: "Virtual Business Law Advice",
        dateOrCadence: "2026-11-04 10:00 AM to 3:00 PM",
        venue: "Virtual Clinic",
      }),
    ];
    expect(summarizeEventsAudit([], published, TODAY).duplicatePairs).toEqual([
      {
        left: "business-law-advice-at-the-exchange-at-beverly-gray-2026-10-21",
        right: "wnylc-small-business-clinic-20261021",
      },
      {
        left: "wnylc-wedi-clinic-20261103",
        right: "small-business-legal-clinic-2026-11-03",
      },
    ]);
  });

  it("calls a page without event data unverifiable, not exact", () => {
    const result = auditEvent(
      erieClinic({
        id: "erie",
        name: "Business Law Advice",
        dateOrCadence: "2026-10-21 3:00 PM to 6:00 PM",
        venue: "334 East Utica Street, Buffalo, NY 14208",
      }),
      pageRead("https://www3.erie.gov/x", "<html><body>Clinic</body></html>"),
      TODAY,
    );
    expect(result.verdict).toBe("unverifiable");
  });

  it("does not read a series page's first session as a wrong date", () => {
    // The first automated run flagged Buffalo Open Coffee Club's weekly rows:
    // its Eventbrite series page states only the 2026-02-17 first session.
    const url =
      "https://www.eventbrite.com/e/buffalo-open-coffee-club-tickets-1983098086761";
    const row = {
      ...OURS.infosec,
      id: "bocc-20261020",
      name: "Buffalo Open Coffee Club",
      dateOrCadence: "2026-10-20 7:30 AM to 9:00 AM",
      startDate: "2026-10-20",
      venue: "Seneca One lobby, 1 Seneca Street Buffalo",
      sourceUrl: url,
    };
    const read = pageRead(url, fixture("eventbrite-bocc-series.html"));
    expect(auditEvent(row, read, TODAY)).toMatchObject({
      verdict: "unverifiable",
      errors: [],
    });
    expect(
      checkCuratedRecord(row, read, { today: TODAY, groups: [] }).flags.map(
        (flag) => flag.kind,
      ),
    ).not.toContain("date-mismatch");
  });
});
