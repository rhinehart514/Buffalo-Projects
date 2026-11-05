import { emptyFeedResult } from "./feedResult";
import { describe, expect, it } from "vitest";

import { EVENT_FEEDS } from "./feeds";

import { readPageEventFacts } from "./jsonLd";
import { fillMeetupVenues } from "./meetupVenues";
import { mergeEventRecords } from "./merge";
import type { EventSourceRecord } from "./schema";
import type { SourcePageReader } from "./sourcePage";
import { VENUE_ON_MEETUP } from "./venues";

const feed = EVENT_FEEDS[0]!;
const attemptedAt = "2026-09-25T12:00:00.000Z";

function event(id: string, dateOrCadence: string): EventSourceRecord {
  return {
    id,
    name: "Founder Session",
    eventFamily: "Founder Session",
    type: "meetup",
    status: "upcoming",
    dateOrCadence,
    host: feed.organization,
    venue: "Buffalo, NY",
    audience: "founders",
    sourceUrl: feed.url,
    imagePath: null,
    imageAlt: null,
    imageSourceUrl: null,
    startDate: dateOrCadence.slice(0, 10),
    isRecurring: false,
    feedId: feed.id,
  };
}

function success(records: EventSourceRecord[]) {
  return {
    feed,
    attemptedAt,
    outcome: { ok: true as const, result: { ...emptyFeedResult(), records } },
  };
}

describe("event feed merging", () => {
  it("keeps two same-name sessions at different times on one source page", () => {
    const records = [
      event("morning", "2026-10-01 10:00 AM to 11:00 AM"),
      event("afternoon", "2026-10-01 2:00 PM to 3:00 PM"),
    ];
    const merged = mergeEventRecords({
      curated: [],
      previous: [],
      attempts: [success(records)],
    });
    expect(merged.records.map((record) => record.id)).toEqual([
      "morning",
      "afternoon",
    ]);
  });

  it("retains upcoming records when a parsed feed suddenly becomes empty, then ages them out", () => {
    const previous = [event("old", "2026-10-01")];
    const held = mergeEventRecords({
      curated: [],
      previous,
      attempts: [success([])],
    });
    expect(held.runs[0]).toMatchObject({ status: "retained", published: 1 });
    expect(held.records).toHaveLength(1);
    const after = mergeEventRecords({
      curated: [],
      previous,
      attempts: [{ ...success([]), attemptedAt: "2026-10-02T12:00:00.000Z" }],
    });
    expect(after.records).toHaveLength(0);
  });

  it("stamps records a feed read, keeps the last read on retained ones, and leaves curated rows unstamped", () => {
    const earlier = "2026-09-24T12:00:00.000Z";
    const read = mergeEventRecords({
      curated: [
        {
          ...event("curated", "2026-10-03"),
          feedId: null,
          sourceUrl: "https://example.com/curated",
        },
      ],
      previous: [],
      attempts: [success([event("fresh", "2026-10-01")])],
    });
    expect(
      Object.fromEntries(
        read.records.map((record) => [record.id, record.sourceCheckedAt]),
      ),
    ).toEqual({ curated: undefined, fresh: attemptedAt });

    const retained = mergeEventRecords({
      curated: [],
      previous: [{ ...event("old", "2026-10-01"), sourceCheckedAt: earlier }],
      attempts: [
        {
          feed,
          attemptedAt,
          outcome: { ok: false as const, error: "timeout" },
        },
      ],
    });
    expect(retained.records.map((record) => record.sourceCheckedAt)).toEqual([
      earlier,
    ]);
  });
});

describe("a small Meetup feed after one of its events starts", () => {
  // Real records from 2026-10-19. Founder Institute's export had already
  // dropped the 1 PM session, so 2 of 3 read as a "suspicious drop" and the
  // run republished its 2026-10-07 copies, whose venues were blank, although
  // each event page states Online.
  const founder = EVENT_FEEDS.find(
    (candidate) => candidate.id === "meetup-buffalo-startup-founder-101",
  )!;
  const AT = "2026-10-19T20:38:05.620Z";
  const record = (
    name: string,
    meetupId: string,
    dateOrCadence: string,
    venue: string,
  ): EventSourceRecord => ({
    id: `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${dateOrCadence.slice(0, 10)}`,
    name,
    eventFamily: "Founder Institute / Meetup",
    type: "founder education meetup",
    status: "upcoming",
    dateOrCadence,
    host: "Founder Institute / Startup Founder 101",
    venue,
    audience: "aspiring and early-stage founders",
    sourceUrl: `https://www.meetup.com/buffalo-startup-founder-101/events/${meetupId}/`,
    imagePath: null,
    imageAlt: null,
    imageSourceUrl: null,
    startDate: dateOrCadence.slice(0, 10),
    isRecurring: false,
    feedId: founder.id,
  });
  const POSITION = "How to Use AI to Position Your Startup to Buyers";
  const MOAT = "IP for AI Startups: How Founders Can Create a Defensible Moat";
  const UNICORN = "Building a Unicorn with AI Agents";
  const position = (venue: string) =>
    record(POSITION, "316871857", "2026-10-20 12:00 PM to 2:00 PM", venue);
  const moat = (venue: string) =>
    record(MOAT, "316992398", "2026-10-26 8:30 PM to 10:30 PM", venue);
  const previous = [
    record(UNICORN, "316700000", "2026-10-19 1:00 PM to 3:00 PM", ""),
    position(""),
    moat(""),
  ];
  // The schema.org node each event page publishes (Meetup, 2026-10-19).
  const page = (name: string, url: string, start: string, end: string) =>
    `<script type="application/ld+json">${JSON.stringify({
      "@context": "https://schema.org",
      "@type": "BusinessEvent",
      name,
      url,
      startDate: start,
      endDate: end,
      eventStatus: "https://schema.org/EventScheduled",
      eventAttendanceMode: "https://schema.org/OnlineEventAttendanceMode",
      location: { "@type": "VirtualLocation", url },
    })}</script>`;
  const PAGES = new Map([
    [
      position("").sourceUrl,
      page(
        POSITION,
        position("").sourceUrl,
        "2026-10-20T12:00:00-04:00",
        "2026-10-20T14:00:00-04:00",
      ),
    ],
    [
      moat("").sourceUrl,
      page(
        MOAT,
        moat("").sourceUrl,
        "2026-10-26T20:30:00-04:00",
        "2026-10-26T22:30:00-04:00",
      ),
    ],
  ]);
  const readPage: SourcePageReader = async (url) => ({
    outcome: "read",
    url,
    httpStatus: 200,
    readAt: AT,
    events: readPageEventFacts(PAGES.get(url) ?? ""),
    text: "",
  });
  const freshRead = async (records: EventSourceRecord[]) => {
    const result = await fillMeetupVenues(
      { ...emptyFeedResult(), records },
      readPage,
    );
    return {
      feed: founder,
      attemptedAt: AT,
      outcome: { ok: true as const, result },
    };
  };
  const venues = (records: readonly EventSourceRecord[]) =>
    Object.fromEntries(records.map((item) => [item.name, item.venue]));

  it("publishes the Online venue each page states instead of blank copies", async () => {
    const merged = mergeEventRecords({
      curated: [],
      previous,
      attempts: [
        await freshRead([position(VENUE_ON_MEETUP), moat(VENUE_ON_MEETUP)]),
      ],
    });
    expect(merged.runs[0]).toMatchObject({ status: "healthy", published: 2 });
    expect(venues(merged.records)).toEqual({
      [POSITION]: "Online",
      [MOAT]: "Online",
    });
  });

  it("retains a future event the read lost, but takes listed ones from the read", async () => {
    const merged = mergeEventRecords({
      curated: [],
      previous,
      attempts: [await freshRead([moat(VENUE_ON_MEETUP)])],
    });
    expect(merged.runs[0]).toMatchObject({ status: "retained" });
    expect(venues(merged.records)).toEqual({
      [UNICORN]: "",
      [POSITION]: "",
      [MOAT]: "Online",
    });
  });
});
