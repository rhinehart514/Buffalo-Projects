import { readEventContext } from "./readContext";
import { collectPastEventEntries } from "./history";
import { describe, expect, it } from "vitest";

import {
  resolvePastEventRedirect,
  type PastEventContext,
  resolveEndedSeriesRedirect,
} from "./pastEventRedirect";
import { seriesSlug } from "./identity";
import type { EventSourceRecord, PublishedEvent } from "./schema";
import { bundledEvents } from "@/test/publishedReads";

const today = "2026-10-30";
const base = bundledEvents()[0]!;

function event(id: string, date: string, name = "LEGO Club"): PublishedEvent {
  return {
    ...base,
    id,
    name,
    host: "Buffalo & Erie County Public Library",
    organization: {
      id: "organization:becpl",
      name: "Buffalo & Erie County Public Library",
    } as PublishedEvent["organization"],
    type: "kids program",
    audience: "children",
    relevance: undefined,
    dateOrCadence: `${date} 4:00 PM to 5:00 PM`,
    occurrenceDates: [date],
    rangeEndDate: null,
    venue: "Central Library",
    place: { id: "place:central", label: "Central Library" },
  };
}

function record(
  id: string,
  dateOrCadence: string,
  overrides: Partial<EventSourceRecord> = {},
): EventSourceRecord {
  return {
    id,
    name: "Pitch10 2026",
    eventFamily: "Pitch10",
    type: "pitch competition",
    status: "upcoming",
    dateOrCadence,
    host: "United Way of Buffalo & Erie County",
    venue: "Seneca One",
    audience: "founders",
    sourceUrl: "https://example.org/pitch10",
    imagePath: null,
    imageAlt: null,
    imageSourceUrl: null,
    startDate: dateOrCadence.slice(0, 10),
    isRecurring: false,
    feedId: null,
    ...overrides,
  };
}

const events = [
  event("lego-club-2026-11-03", "2026-11-03"),
  event("lego-club-2026-11-10", "2026-11-10"),
];
const records = [
  record("pitch10-2026", "2026-10-22 6:00 PM to 10:00 PM"),
  record("cancelled-gala-2026-11-20", "2026-11-20 7:00 PM", {
    name: "Gala",
    status: "inactive",
  }),
];
const ledger = {
  "lego-club-2026-10-27": {
    firstSeenAt: "2026-10-25T12:00:00.000Z",
    removedAt: "2026-10-28T12:00:00.000Z",
  },
  "storytime-2026-10-27": {
    firstSeenAt: "2026-10-25T12:00:00.000Z",
    removedAt: "2026-10-28T12:00:00.000Z",
  },
  "withdrawn-talk-2026-11-12": {
    firstSeenAt: "2026-10-25T12:00:00.000Z",
    removedAt: "2026-10-29T12:00:00.000Z",
  },
};
const context: PastEventContext = {
  today,
  events,
  records,
  ledger,
  past: collectPastEventEntries(today, records, ledger),
};

describe("past event redirects", () => {
  it("sends an ended occurrence to its series page", () => {
    expect(resolvePastEventRedirect("lego-club-2026-10-27", context)).toBe(
      "/events/series/lego-club",
    );
  });

  it("sends an ended event with no series to its topic page", () => {
    expect(resolvePastEventRedirect("pitch10-2026", context)).toBe(
      "/events/topic/startups",
    );
  });

  it("sends a published event with no series or kept record to /events", () => {
    expect(resolvePastEventRedirect("storytime-2026-10-27", context)).toBe(
      "/events",
    );
  });

  it("sends an id two hosts' series share to their common topic", () => {
    const tonawanda = {
      ...events[0]!,
      id: "lego-club-2026-11-04",
      host: "Town of Tonawanda Library",
      organization: {
        id: "organization:tonawanda",
        name: "Town of Tonawanda Library",
      } as PublishedEvent["organization"],
    };
    expect(
      resolvePastEventRedirect("lego-club-2026-10-27", {
        ...context,
        events: [
          ...events,
          tonawanda,
          {
            ...tonawanda,
            id: "lego-club-2026-11-11",
            occurrenceDates: ["2026-11-11"],
            dateOrCadence: "2026-11-11 4:00 PM",
          },
        ],
      }),
    ).toBe("/events/topic/family");
  });

  it("keeps a 404 for events withdrawn before their date", () => {
    expect(
      resolvePastEventRedirect("withdrawn-talk-2026-11-12", context),
    ).toBeNull();
    expect(
      resolvePastEventRedirect("cancelled-gala-2026-11-20", context),
    ).toBeNull();
  });

  it("keeps a 404 for ids Buffalo Projects never published", () => {
    expect(resolvePastEventRedirect("made-up-page", context)).toBeNull();
    expect(resolvePastEventRedirect("made-up-2026-01-01", context)).toBeNull();
  });

  it("redirects an unknown dated id only to a series it clearly belongs to", () => {
    // Dropped from the ledger after its retention window, but its base is a
    // live series.
    expect(resolvePastEventRedirect("lego-club-2026-06-02", context)).toBe(
      "/events/series/lego-club",
    );
  });

  it("runs against live data", async () => {
    const context = await readEventContext();
    expect(
      resolvePastEventRedirect("never-published-anything", {
        today: context.today,
        events: context.events,
        records: context.records,
        ledger: context.firstSeen,
        past: collectPastEventEntries(
          context.today,
          context.records,
          context.firstSeen,
        ),
      }),
    ).toBeNull();
  });
});

describe("ended series redirects", () => {
  const past = [
    {
      id: "hon-shirley-chisholm-library-book-sale-2026-11-07",
      date: "2026-11-07",
      host: "Buffalo & Erie County Public Library",
      name: "Hon. Shirley Chisholm Library Book Sale",
    },
  ];

  it("moves a series that ran to the page that outlives it", () => {
    const target = resolveEndedSeriesRedirect(
      "hon-shirley-chisholm-library-book-sale",
      past,
    );
    expect(target).not.toBeNull();
    expect(target).toMatch(/^\/events(\/topic\/[a-z-]+)?$/u);
  });

  it("finds a series whose slug carried its host", () => {
    expect(
      resolveEndedSeriesRedirect(
        seriesSlug(`${past[0]!.name} ${past[0]!.host}`),
        past,
      ),
    ).not.toBeNull();
  });

  it("keeps a slug no listing ever used a 404", () => {
    expect(resolveEndedSeriesRedirect("never-a-series", past)).toBeNull();
  });
});
