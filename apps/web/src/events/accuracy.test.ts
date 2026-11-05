import { type PageEventFacts } from "./sourceFacts";
import { describe, expect, it } from "vitest";

import {
  auditEvent,
  auditPopulation,
  eventsAuditMarkdown,
  likelyDuplicatePairs,
  summarizeEventsAudit,
  type EventAuditResult,
} from "./accuracy";

import type { EventSourceRecord, PublishedEvent } from "./schema";
import type { SourcePageRead } from "./sourcePage";

const TODAY = "2026-10-19";
const URL = "https://example.org/events/hack-night";
const READ_AT = "2026-10-19T12:00:00.000Z";

const ours = {
  id: "hack-night-2026-10-22",
  name: "Hack Night",
  feedId: "feed",
  sourceUrl: URL,
  dateOrCadence: "2026-10-22 6:00 PM to 8:00 PM",
  startDate: "2026-10-22",
  venue: "Hatch, 1 Ellicott St, Buffalo, NY",
};

function facts(overrides: Partial<PageEventFacts> = {}): PageEventFacts {
  return {
    name: "Hack Night",
    url: URL,
    startDate: "2026-10-22T18:00:00-04:00",
    endDate: "2026-10-22T20:00:00-04:00",
    status: "scheduled",
    attendance: "offline",
    place: "Hatch, 1 Ellicott St, Buffalo, NY",
    ...overrides,
  };
}

function read(events: PageEventFacts[]): SourcePageRead {
  return {
    outcome: "read",
    url: URL,
    httpStatus: 200,
    readAt: READ_AT,
    events,
    text: "",
  };
}

describe("auditEvent", () => {
  it("calls a matching page exact", () => {
    expect(auditEvent(ours, read([facts()]), TODAY)).toMatchObject({
      verdict: "exact",
      errors: [],
      note: null,
    });
  });

  it("counts a 404/410 as removed and a failed read as unverifiable", () => {
    expect(
      auditEvent(
        ours,
        { outcome: "gone", url: URL, httpStatus: 410, readAt: READ_AT },
        TODAY,
      ),
    ).toMatchObject({
      verdict: "error",
      errors: [{ type: "removed", severity: "material", source: "HTTP 410" }],
    });
    expect(
      auditEvent(
        ours,
        {
          outcome: "failed",
          url: URL,
          httpStatus: 503,
          readAt: READ_AT,
          reason: "HTTP 503",
        },
        TODAY,
      ),
    ).toMatchObject({
      verdict: "unverifiable",
      note: "source unreadable: HTTP 503",
    });
  });

  it("says why a page with events but no match is unverifiable", () => {
    const other = facts({
      url: "https://example.org/events/other",
      startDate: "2026-11-30T18:00:00-05:00",
      endDate: null,
    });
    expect(auditEvent(ours, read([other, other]), TODAY).note).toBe(
      "no event on the source page matches this one",
    );
  });

  it("flags a cancelled event, a different time, and a multi-day range", () => {
    const result = auditEvent(
      ours,
      read([
        facts({
          status: "cancelled",
          startDate: "2026-10-22T19:00:00-04:00",
          endDate: "2026-10-24T17:00:00-04:00",
        }),
      ]),
      TODAY,
    );
    expect(result.verdict).toBe("error");
    expect(result.errors.map((error) => error.type)).toEqual([
      "cancelled-still-listed",
      "wrong-time",
      "wrong-end-date",
    ]);
    expect(result.errors[1]).toMatchObject({
      ours: "6:00 PM",
      source: "7:00 PM",
    });
  });

  it("flags a date the source does not state for the same URL", () => {
    const result = auditEvent(
      { ...ours, dateOrCadence: "2026-10-22", startDate: "2026-10-22" },
      read([facts({ startDate: "2026-10-23", endDate: null })]),
      TODAY,
    );
    expect(result.errors).toEqual([
      {
        type: "wrong-date",
        severity: "material",
        ours: "2026-10-22",
        source: "2026-10-23",
      },
    ]);
  });

  it("does not call an overnight event multi-day", () => {
    const overnight = {
      ...ours,
      dateOrCadence: "2026-10-22 7:00 PM to 1:00 AM",
    };
    expect(
      auditEvent(
        overnight,
        read([
          facts({
            startDate: "2026-10-22T19:00:00-04:00",
            endDate: "2026-10-23T01:00:00-04:00",
          }),
        ]),
        TODAY,
      ).verdict,
    ).toBe("exact");
  });

  describe("venues", () => {
    const venueErrors = (venue: string, page: Partial<PageEventFacts>) =>
      auditEvent({ ...ours, venue }, read([facts(page)]), TODAY).errors;

    it("rates a blank venue by whether the source names a place", () => {
      expect(venueErrors("", {})).toMatchObject([
        { type: "wrong-venue", severity: "material", ours: "(blank)" },
      ]);
      expect(
        venueErrors("", { attendance: "online", place: null }),
      ).toMatchObject([
        { type: "wrong-venue", severity: "minor", source: "Online" },
      ]);
    });

    it("rates a placeholder venue as minor", () => {
      expect(venueErrors("Venue on Meetup", {})).toMatchObject([
        { type: "wrong-venue", severity: "minor", ours: "Venue on Meetup" },
      ]);
    });

    it("catches in-person shown as online, and online shown as a place", () => {
      expect(venueErrors("Online", {})).toMatchObject([
        { type: "wrong-venue", severity: "material", ours: "Online" },
      ]);
      expect(
        venueErrors("Hatch, 1 Ellicott St", {
          attendance: "online",
          place: null,
        }),
      ).toMatchObject([{ type: "wrong-venue", severity: "material" }]);
    });

    it("catches a different place and accepts a shared word", () => {
      expect(venueErrors("Seneca One Tower", {})).toHaveLength(1);
      expect(venueErrors("Hatch at Ellicott", {})).toEqual([]);
      expect(venueErrors("Zoom and Hatch", {})).toEqual([]);
    });

    // buffalo-build-day-2026-11-10: Luma hides the street, its page says "Buffalo, NY".
    it("accepts a hidden-address venue when the source states only the city", () => {
      expect(
        venueErrors(
          "Buffalo, NY (address shared with registered participants)",
          { place: "Buffalo, NY" },
        ),
      ).toEqual([]);
      expect(
        venueErrors(
          "Rochester, NY (address shared with registered participants)",
          { place: "Buffalo, NY" },
        ),
      ).toHaveLength(1);
    });

    it("has nothing to compare when the source names no place", () => {
      expect(venueErrors("Anywhere", { place: null })).toEqual([]);
    });

    // family-story-time-2026-11-13: LibCal's JSON-LD names only the room.
    it("has nothing to compare when the source names only a room", () => {
      for (const room of [
        "Community Room",
        "Meeting Room",
        "Auditorium",
        "Meeting Room B",
      ]) {
        expect(
          venueErrors("Aurora Town Public Library", { place: room }),
        ).toEqual([]);
      }
      expect(
        venueErrors("Aurora Town Public Library", {
          place: "Kleinhans Music Hall",
        }),
      ).toHaveLength(1);
    });
  });
});

describe("auditPopulation", () => {
  it("keeps dated events from today through the window, sorted by id", () => {
    const event = (id: string, startDate: string | null) =>
      ({ id, startDate }) as PublishedEvent;
    expect(
      auditPopulation(
        [
          event("b", "2026-10-20"),
          event("past", "2026-10-18"),
          event("a", "2026-11-18"),
          event("late", "2026-11-19"),
          event("undated", null),
        ],
        TODAY,
        30,
      ).map((item) => item.id),
    ).toEqual(["a", "b"]);
  });
});

function record(
  overrides: Partial<EventSourceRecord> & { id: string },
): EventSourceRecord {
  return {
    name: "Small Business Legal Clinic",
    host: `Host ${overrides.id}`,
    feedId: null,
    sourceUrl: `https://example.org/${overrides.id}`,
    dateOrCadence: "2026-11-03 3:00 PM to 6:00 PM",
    startDate: "2026-11-03",
    venue: "",
    ...overrides,
  } as EventSourceRecord;
}

describe("likelyDuplicatePairs", () => {
  it("pairs two sources at the same times when one names the other's place", () => {
    const clinic = record({
      id: "clinic",
      feedId: "wnylc",
      venue: "WEDI, 1432 Niagara Street, Buffalo, NY",
    });
    const named = record({
      id: "named",
      name: "Legal clinic at WEDI",
      venue: "Niagara Street",
    });
    const otherTime = record({
      id: "other-time",
      venue: "WEDI",
      dateOrCadence: "2026-11-03 4:00 PM to 6:00 PM",
    });
    const sameSource = record({
      id: "same-source",
      feedId: "wnylc",
      // Names the clinic's place, but comes from the same feed.
      name: "Clinic at WEDI",
      venue: "Other Hall",
    });
    expect(
      likelyDuplicatePairs([clinic, named, otherTime, sameSource], TODAY).map(
        (pair) => [pair.left.id, pair.right.id],
      ),
    ).toEqual([["clinic", "named"]]);
  });

  it("does not pair on an online or placeholder venue", () => {
    expect(
      likelyDuplicatePairs(
        [
          record({ id: "a", feedId: "x", venue: "Online" }),
          record({ id: "b", name: "Online clinic", venue: "Online" }),
        ],
        TODAY,
      ),
    ).toEqual([]);
  });
});

describe("summary and Markdown", () => {
  const results: EventAuditResult[] = [
    { ...ours, verdict: "exact", errors: [], note: null },
    {
      ...ours,
      id: "moved",
      verdict: "error",
      errors: [
        {
          type: "wrong-venue",
          severity: "minor",
          ours: "Venue on Meetup",
          source: "A | B",
        },
      ],
      note: null,
    },
    {
      ...ours,
      id: "gone",
      verdict: "error",
      errors: [
        {
          type: "removed",
          severity: "material",
          ours: "listed for 2026-10-22",
          source: "HTTP 404",
        },
      ],
      note: null,
    },
    {
      ...ours,
      id: "quiet",
      verdict: "unverifiable",
      errors: [],
      note: "the source page publishes no schema.org Event data",
    },
  ];
  const population = [
    record({ id: "blank", feedId: "x", venue: "" }),
    record({ id: "placed", venue: "Somewhere" }),
  ];

  it("counts verdicts, error types, and blank venues", () => {
    expect(summarizeEventsAudit(results, population, TODAY)).toEqual({
      sampled: 4,
      verified: 3,
      exact: 1,
      withError: 2,
      withMaterialError: 1,
      unverifiable: 1,
      byType: { "wrong-venue": 1, removed: 1 },
      duplicatePairs: [],
      blankVenues: ["blank"],
    });
  });

  it("renders rates, an escaped error table, and the unverifiable list", () => {
    const summary = {
      ...summarizeEventsAudit(results, population, TODAY),
      duplicatePairs: [{ left: "x", right: "y" }],
    };
    const markdown = eventsAuditMarkdown(summary, results, {
      today: TODAY,
      days: 30,
      seed: "s",
      population: 2,
    });
    expect(markdown).toContain("- Any error: 2 (66.7% of verified)");
    expect(markdown).toContain("- Material error: 1 (33.3% of verified)");
    expect(markdown).toContain(
      "| `moved` | wrong-venue (minor) | Venue on Meetup | A / B |",
    );
    expect(markdown).toContain(
      "- `quiet`: the source page publishes no schema.org Event data",
    );
    expect(markdown).toContain("Duplicate: `x` and `y`");
  });

  it("says n/a when nothing was verified", () => {
    const empty = summarizeEventsAudit([], [], TODAY);
    expect(
      eventsAuditMarkdown(empty, [], {
        today: TODAY,
        days: 30,
        seed: "s",
        population: 0,
      }),
    ).toContain("- Any error: 0 (n/a of verified)");
  });
});
