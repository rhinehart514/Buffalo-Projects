import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { parseCuratedEvents } from "./curated";
import { EVENT_FEEDS, type EventFeed } from "./feeds";
import { parseIcsFeed } from "./ics";
import { eventUrlKey, mergeEventRecords } from "./merge";
import type { EventSourceRecord } from "./schema";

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

  it("reads Meetup's TZID times and treats a missing location as unknown", () => {
    const result = parseIcsFeed(
      fixture("meetup.ics"),
      feed("meetup-buffalo-code-coffee"),
      NOW,
    );

    expect(result.records).toEqual([
      expect.objectContaining({
        dateOrCadence: "2026-10-04 12:00 PM to 3:00 PM",
        venue: "",
        sourceUrl:
          "https://www.meetup.com/buffalo-code-coffee/events/316186788/",
      }),
    ]);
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
