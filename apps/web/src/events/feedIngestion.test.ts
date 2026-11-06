import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { parseCuratedEvents } from "./curated";
import { EVENT_FEEDS, type EventFeed } from "./feeds";
import { eventOccurrence, calendarOccurrenceTiming } from "./occurrence";
import { parseIcsFeed } from "./ics";
import { buildPublishedEventsSnapshot } from "./pipeline";
import { EventsArtifactSchema } from "./schema";
import { eventUrlKey, mergeEventRecords } from "./merge";
import type { EventSourceRecord } from "./schema";
import { parseSquarespaceEvents } from "./squarespace";

function fixture(name: string): string {
  return readFileSync(
    resolve(process.cwd(), "src/events/__fixtures__", name),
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

const NOW = new Date("2026-09-25T12:00:00Z");
const CSV_HEADER =
  "id,event_name,event_family,type,ecosystem_group,directory_role,status,date_or_cadence,host,venue_or_channel,audience,evidence_count,directory_value,priority,source_url,next_harvest,image_path,image_alt,image_source_url";

describe("calendar feed ingestion", () => {
  it("keeps a floating all-day ICS event on its published date under UTC", () => {
    const text = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      "UID:all-day-1",
      "SUMMARY:Maker Day",
      "DTSTART;VALUE=DATE:20261001",
      "DTEND;VALUE=DATE:20261002",
      "LOCATION:Buffalo, NY",
      "URL:https://buffalolib.libcal.com/event/123",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const result = parseIcsFeed(
      text,
      feed("libcal-buffalo-erie-library"),
      new Date("2026-10-01T12:00:00Z"),
    );
    expect(result.records[0]).toMatchObject({
      startDate: "2026-10-01",
      dateOrCadence: "2026-10-01",
    });
  });

  it("keeps a floating ICS time in Buffalo wall time under UTC", () => {
    const text = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      "UID:floating-1",
      "SUMMARY:Maker Night",
      "DTSTART:20261001T180000",
      "DTEND:20261001T200000",
      "LOCATION:Buffalo, NY",
      "URL:https://buffalolib.libcal.com/event/124",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const result = parseIcsFeed(
      text,
      feed("libcal-buffalo-erie-library"),
      new Date("2026-10-01T12:00:00Z"),
    );
    expect(result.records[0]).toMatchObject({
      startDate: "2026-10-01",
      dateOrCadence: "2026-10-01 6:00 PM to 8:00 PM",
    });
  });
  it("preserves an unstated end through merge, artifact validation and publication", () => {
    const text = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      "UID:no-end",
      "SUMMARY:Maker Evening",
      "DTSTART:20261001T180000",
      "LOCATION:Buffalo, NY",
      "URL:https://buffalolib.libcal.com/event/125",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const source = feed("libcal-buffalo-erie-library");
    const parsed = parseIcsFeed(text, source, NOW);
    const merged = mergeEventRecords({
      curated: [],
      previous: [],
      attempts: [
        {
          feed: source,
          attemptedAt: NOW.toISOString(),
          outcome: { ok: true, result: parsed },
        },
      ],
    });
    const artifact = EventsArtifactSchema.parse({
      generatedAt: NOW.toISOString(),
      records: merged.records,
    });
    const record = buildPublishedEventsSnapshot(artifact.records, {
      generatedAt: artifact.generatedAt,
      today: "2026-09-25",
    }).events[0]!;
    expect(record.dateOrCadence).toBe("2026-10-01 6:00 PM");
    expect(eventOccurrence(record)).toEqual({
      dates: ["2026-10-01"],
      rangeEndDate: null,
    });
    expect(calendarOccurrenceTiming(record, "2026-10-01")).toMatchObject({
      endMinutes: 19 * 60,
    });
  });

  it("turns a Luma feed into upcoming WNY or online records", () => {
    const result = parseIcsFeed(
      fixture("luma.ics"),
      feed("luma-techbuffalo"),
      NOW,
    );

    expect(result).toMatchObject({
      pastCount: 1,
      outOfScopeCount: 1,
      cancelledCount: 1,
      rejected: [],
    });
    expect(result.records).toEqual([
      expect.objectContaining({
        id: "women-in-tech-meetup-tech-across-generations-2026-09-29",
        dateOrCadence: "2026-09-29 2:00 PM to 4:00 PM",
        venue: "Seneca One, 1 Seneca St, Buffalo, NY 14203, USA",
        sourceUrl: "https://luma.com/techbu-vo8t",
        host: "TechBuffalo",
        feedId: "luma-techbuffalo",
        status: "upcoming",
      }),
      expect.objectContaining({
        id: "cleantech-office-hours-2026-10-02",
        venue: "Online",
      }),
    ]);
  });

  it("reads Meetup's TZID times and says where an unstated venue is stated", () => {
    const result = parseIcsFeed(
      fixture("meetup.ics"),
      feed("meetup-buffalo-code-coffee"),
      NOW,
    );

    expect(result.records).toEqual([
      expect.objectContaining({
        dateOrCadence: "2026-10-04 12:00 PM to 3:00 PM",
        venue: "Venue on Meetup",
        sourceUrl:
          "https://www.meetup.com/buffalo-code-coffee/events/316186788/",
      }),
    ]);
  });
});

describe("broad calendar readers", () => {
  it("keeps a UB listing's title, categories, and description for classification", () => {
    const result = parseIcsFeed(
      fixture("ub-calendar.ics"),
      feed("ub-calendar"),
      NOW,
    );

    expect(result.records).toHaveLength(11);
    const hackathon = result.records.find(
      (record) => record.name === "AI Hackathon",
    )!;
    expect(hackathon).toMatchObject({
      dateOrCadence: "2026-10-03 9:00 AM to 5:00 PM",
      venue: "Natural Sciences Complex - Room 225",
      sourceUrl: "https://calendar.buffalo.edu/event/ai-hackathon-3/",
      feedId: "ub-calendar",
    });
    const text = result.listingText.get(hackathon.id)!;
    expect(text).toContain("Entrepreneurship and Commercialization");
    expect(text).toContain("Startup and Innovation Collaboratory");
    // The calendar's link boilerplate is not the listing's own words.
    expect(text).not.toContain("View the full event details");
  });

  it("reads LibCal's category-filtered feed and drops past events", () => {
    const result = parseIcsFeed(
      fixture("libcal.ics"),
      feed("libcal-buffalo-erie-library"),
      NOW,
    );

    expect(result.pastCount).toBe(4);
    expect(result.records.map((record) => record.sourceUrl)).toContain(
      "https://buffalolib.libcal.com/event/17527746",
    );
  });

  it("fails a feed that reaches its own event cap instead of publishing a cut list", () => {
    expect(() =>
      parseIcsFeed(
        fixture("libcal.ics"),
        { ...feed("libcal-buffalo-erie-library"), maxEvents: 8 },
        NOW,
      ),
    ).toThrow(/8-event cap/);
  });

  it("reads a Squarespace event list with exact times from its export links", () => {
    const result = parseSquarespaceEvents(
      fixture("wnylc-events.html"),
      feed("squarespace-wnylc"),
      NOW,
    );

    expect(result.rejected).toEqual([]);
    expect(result.records.map((record) => record.name)).toEqual([
      "CLARO",
      "Gerard Place Outreach",
      "Small Business Legal Clinic",
    ]);
    expect(result.records[2]).toMatchObject({
      id: "small-business-legal-clinic-2026-10-06",
      dateOrCadence: "2026-10-06 12:00 PM to 2:00 PM",
      venue: "WEDI, 1432 Niagara Street, Buffalo, NY 14213",
      host: "Western New York Law Center",
      sourceUrl: expect.stringMatching(
        /^https:\/\/www\.wnylc\.com\/news-events\//,
      ),
    });
  });

  it("rejects a Squarespace listing whose shape does not match the contract", () => {
    const html = fixture("wnylc-events.html").replace(
      /dates=20261006T160000Z\/20261006T180000Z/,
      "dates=soon",
    );
    const result = parseSquarespaceEvents(html, feed("squarespace-wnylc"), NOW);

    expect(result.records).toHaveLength(2);
    expect(result.rejected).toEqual([
      "Small Business Legal Clinic: unreadable export dates",
    ]);
  });

  it("fails loudly when the page no longer has a Squarespace event list", () => {
    expect(() =>
      parseSquarespaceEvents(
        "<html><body>Maintenance</body></html>",
        feed("squarespace-wnylc"),
        NOW,
      ),
    ).toThrow(/no Squarespace event list/);
  });
});

describe("curated directory", () => {
  it("accepts rows that omit empty trailing image columns", () => {
    const records = parseCuratedEvents(
      `${CSV_HEADER}\nsample-night,Sample Night,Sample,meetup,g,r,upcoming,2026-10-13 6:00 PM,Host,Venue,builders,,,P0,https://example.org/night,`,
      () => true,
    );

    expect(records[0]).toMatchObject({
      id: "sample-night",
      startDate: "2026-10-13",
      imagePath: null,
      feedId: null,
    });
  });

  it("rejects a row with a split, unquoted field", () => {
    expect(() =>
      parseCuratedEvents(
        `${CSV_HEADER}\nx,X,X,t,g,r,upcoming,2026-10-13,H,V,A,,,P0,https://example.org/x,,/events/x.png,Alt,https://img.example/c_crop,h_415`,
        () => true,
      ),
    ).toThrow();
  });
});

describe("merging feeds with the curated directory", () => {
  const curated: EventSourceRecord = {
    id: "techbuffalo-wit-generations",
    name: "Women in Tech (curated name)",
    eventFamily: "Women in Tech WNY",
    type: "AI governance meetup",
    status: "upcoming",
    dateOrCadence: "2026-09-29",
    host: "TechBuffalo",
    venue: "Seneca One",
    audience: "WNY women in tech",
    sourceUrl: "https://lu.ma/techbu-vo8t/",
    imagePath: null,
    imageAlt: null,
    imageSourceUrl: null,
    startDate: "2026-09-29",
    isRecurring: false,
    feedId: null,
  };
  const luma = feed("luma-techbuffalo");
  const parsed = parseIcsFeed(fixture("luma.ics"), luma, NOW);

  it("keeps the curated id and wording while the feed owns the facts", () => {
    const { records, runs } = mergeEventRecords({
      curated: [curated],
      attempts: [
        {
          feed: luma,
          attemptedAt: NOW.toISOString(),
          outcome: { ok: true, result: parsed },
        },
      ],
      previous: [],
    });

    expect(records).toHaveLength(2);
    expect(records[0]).toMatchObject({
      id: "techbuffalo-wit-generations",
      type: "AI governance meetup",
      name: "Women in Tech Meetup: Tech Across Generations",
      dateOrCadence: "2026-09-29 2:00 PM to 4:00 PM",
      feedId: "luma-techbuffalo",
    });
    expect(runs[0]).toMatchObject({ status: "healthy", published: 2 });
  });

  it("keeps the curated venue when the feed does not state one", () => {
    const [first] = parsed.records;
    if (!first) {
      throw new Error("expected a parsed luma record");
    }
    const { records } = mergeEventRecords({
      curated: [curated],
      attempts: [
        {
          feed: luma,
          attemptedAt: NOW.toISOString(),
          outcome: {
            ok: true,
            result: { ...parsed, records: [{ ...first, venue: "" }] },
          },
        },
      ],
      previous: [],
    });

    expect(records[0]).toMatchObject({
      id: "techbuffalo-wit-generations",
      venue: "Seneca One",
    });
  });

  it("retains a failed feed's previous records", () => {
    const { records, runs } = mergeEventRecords({
      curated: [],
      attempts: [
        {
          feed: luma,
          attemptedAt: NOW.toISOString(),
          outcome: {
            ok: false,
            error: "Collector request failed with HTTP 503",
          },
        },
      ],
      previous: parsed.records,
    });

    expect(records).toHaveLength(2);
    expect(runs[0]).toMatchObject({
      status: "retained",
      reason: "Collector request failed with HTTP 503",
    });
  });

  it("treats lu.ma, www, and trailing slashes as the same event URL", () => {
    expect(eventUrlKey("https://lu.ma/Techbu-VO8T/")).toBe(
      eventUrlKey("https://luma.com/techbu-vo8t"),
    );
  });
});
