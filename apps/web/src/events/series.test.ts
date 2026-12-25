import { eventIdDate } from "./identity";
import { describe, expect, it } from "vitest";

import type { PublishedEvent } from "./schema";
import {
  listEventSeries,
  listSeriesSummaries,
  pastBySeries,
  type PastEventEntry,
  pastOccurrences,
  seriesForEvent,
  summarizeSeries,
} from "./series";
import { bundledEvents } from "@/test/publishedReads";

const base = bundledEvents()[0]!;

function fixtureEvent(
  id: string,
  date: string,
  overrides: Partial<PublishedEvent> = {},
): PublishedEvent {
  return {
    ...base,
    id,
    name: "LEGO Club",
    host: "Buffalo & Erie County Public Library",
    organization: {
      id: "organization:becpl",
      name: "Buffalo & Erie County Public Library",
    } as PublishedEvent["organization"],
    type: "kids program",
    audience: "children",
    relevance: undefined,
    admission: undefined,
    dateOrCadence: `${date} 4:00 PM to 5:00 PM`,
    occurrenceDates: [date],
    rangeEndDate: null,
    venue: "Central Library",
    place: { id: "place:central", label: "Central Library" },
    checkedAt: "2026-10-30T11:00:00.000Z",
    ...overrides,
  };
}

const today = "2026-10-30";

describe("event id dates", () => {
  it("reads every feed id shape", () => {
    expect(eventIdDate("lego-club-2026-10-27")).toEqual({
      base: "lego-club",
      date: "2026-10-27",
    });
    expect(eventIdDate("bocc-20261027")).toEqual({
      base: "bocc",
      date: "2026-10-27",
    });
    expect(eventIdDate("six-2027-06-13-18-30")).toEqual({
      base: "six",
      date: "2027-06-13",
    });
    expect(eventIdDate("lucy-darling-2026-11-14-3659b495")).toEqual({
      base: "lucy-darling",
      date: "2026-11-14",
    });
    expect(eventIdDate("pitch10-2026")).toEqual({
      base: "pitch10",
      date: null,
    });
    expect(eventIdDate("buffalo-open-coffee-club")).toEqual({
      base: "buffalo-open-coffee-club",
      date: null,
    });
  });
});

describe("series grouping", () => {
  const events = [
    fixtureEvent("lego-club-2026-11-03", "2026-11-03"),
    fixtureEvent("lego-club-2026-11-05", "2026-11-05", {
      // Same organization, the other spelling, a different branch.
      host: "Buffalo and Erie County Public Library",
      venue: "Kenmore Branch",
      place: { id: "place:kenmore", label: "Kenmore Branch" },
    }),
    fixtureEvent("lego-club-2026-11-04", "2026-11-04", {
      host: "Town of Tonawanda Library",
      organization: {
        id: "organization:tonawanda",
        name: "Town of Tonawanda Library",
      } as PublishedEvent["organization"],
    }),
    fixtureEvent("open-skating-2026-11-01", "2026-11-01", {
      name: "Open Skating",
    }),
    fixtureEvent("past-thing-2026-10-01", "2026-10-01", { name: "Past" }),
  ];

  it("groups by organization and name, across host spellings and venues", () => {
    const series = listEventSeries(events, today);
    const becpl = series.find((group) =>
      group.key.startsWith("organization:becpl|lego"),
    )!;
    expect(becpl.upcoming.map((entry) => entry.event.id)).toEqual([
      "lego-club-2026-11-03",
      "lego-club-2026-11-05",
    ]);
    expect([...becpl.idBases]).toEqual(["lego-club"]);
    // Past-only programs have no series.
    expect(series.some((group) => group.name === "Past")).toBe(false);
  });

  it("adds the host to the slug only when two hosts share a name", () => {
    const slugs = listEventSeries(events, today).map((group) => group.slug);
    expect(slugs).toContain("lego-club-buffalo-and-erie-county-public-library");
    expect(slugs).toContain("lego-club-town-of-tonawanda-library");
    expect(slugs).toContain("open-skating");
  });

  it("finds the series of an event", () => {
    expect(seriesForEvent(events[0]!, events, today)?.slug).toBe(
      "lego-club-buffalo-and-erie-county-public-library",
    );
  });

  it("lists a page at two dates and indexes at two upcoming or three in all", () => {
    const summaries = listSeriesSummaries(events, today, []);
    const becpl = summaries.find(
      (s) =>
        s.series.organizationId === "organization:becpl" &&
        s.series.name === "LEGO Club",
    )!;
    expect(becpl).toMatchObject({ listed: true, indexable: true });
    // One upcoming date and nothing past: no page.
    expect(summaries.some((s) => s.series.name === "Open Skating")).toBe(false);

    const all = listEventSeries(events, today);
    const skating = all.find((s) => s.name === "Open Skating")!;
    const onePast = [{ id: "open-skating-2026-10-25", date: "2026-10-25" }];
    expect(summarizeSeries(skating, all, onePast)).toMatchObject({
      pastCount: 1,
      listed: true,
      indexable: false,
    });
    const twoPast = [
      ...onePast,
      { id: "open-skating-2026-10-18", date: "2026-10-18" },
    ];
    expect(summarizeSeries(skating, all, twoPast)).toMatchObject({
      pastCount: 2,
      indexable: true,
    });
  });

  it("counts a past ledger id only when its base names one series", () => {
    const all = listEventSeries(events, today);
    const lego = all.filter((group) => group.name === "LEGO Club");
    const past = [{ id: "lego-club-2026-10-27", date: "2026-10-27" }];
    // Both library systems run a "lego-club": the id could be either's.
    for (const group of lego) {
      expect(pastOccurrences(group, all, past)).toEqual([]);
    }
    const kept = [
      {
        id: "lego-club-2026-10-20",
        date: "2026-10-20",
        sourceKey: "town of tonawanda library|lego club",
      },
    ];
    const tonawanda = lego.find((group) =>
      group.slug.endsWith("tonawanda-library"),
    )!;
    expect(pastOccurrences(tonawanda, all, kept)).toHaveLength(1);
  });
});

describe("past dates of every series at once", () => {
  const org = (id: string): PublishedEvent["organization"] => ({
    ...base.organization,
    id: `organization:${id}`,
    name: id,
  });
  const yoga = (id: string, organization: string, host = organization) =>
    fixtureEvent(id, "2026-11-10", {
      name: `Yoga ${id}`,
      host,
      organization: org(organization),
    });
  const events = [
    // One host and name filed under two organizations: both hold its key.
    fixtureEvent("lego-club-2026-11-03", "2026-11-03"),
    fixtureEvent("lego-night-2026-11-04", "2026-11-04", {
      organization: org("other"),
    }),
    // An id base two programs share, and one three do.
    yoga("yoga-2026-11-10", "a"),
    yoga("yoga-2026-11-10-2", "b"),
    yoga("chess-2026-11-10", "a"),
    yoga("chess-2026-11-10-2", "b"),
    yoga("chess-2026-11-10-3", "c"),
    // A base only one program has.
    yoga("choir-2026-11-10", "a"),
  ];
  const lego = "buffalo & erie county public library|lego club";
  const entry = (id: string, key?: string): PastEventEntry => ({
    id,
    date: "2026-10-01",
    sourceKey: key,
  });
  const cases = {
    "nothing past": [],
    "a source key two series hold": [entry("anything", lego)],
    "a base two series share": [entry("yoga-2026-10-01")],
    "a base three series share": [entry("chess-2026-10-01")],
    "one id listed twice": [
      entry("choir-2026-10-01"),
      entry("choir-2026-10-01"),
    ],
    "one id listed twice, for two different series": [
      entry("choir-2026-10-01"),
      entry("choir-2026-10-01", lego),
    ],
    "an id whose key no series holds": [entry("choir-2026-10-01", "x|y")],
  };

  it.each(Object.entries(cases))(
    "counts %s as one series at a time does",
    (_label, past) => {
      const all = listEventSeries(events, today);
      const matched = pastBySeries(all, past);
      for (const series of all) {
        expect(matched.get(series.key) ?? []).toEqual(
          pastOccurrences(series, all, past),
        );
      }
      const summaries = listSeriesSummaries(events, today, past);
      const alone = all
        .map((series) => summarizeSeries(series, all, past))
        .filter((summary) => summary.listed);
      expect(summaries).toHaveLength(alone.length);
      expect(summaries).toEqual(expect.arrayContaining(alone));
    },
  );

  it("reads each past entry once however many series there are", () => {
    const programs = Array.from({ length: 40 }, (_, n) =>
      yoga(`program-${n}-2026-11-10`, `host-${n}`),
    );
    let reads = 0;
    const past = Array.from({ length: 50 }, (_, n) => ({
      get id() {
        reads += 1;
        return `program-${n % 40}-2026-10-${String((n % 28) + 1).padStart(2, "0")}`;
      },
      date: "2026-10-01",
    }));
    const readsFor = (events: readonly PublishedEvent[]) => {
      reads = 0;
      listSeriesSummaries(events, today, past);
      return reads;
    };
    const one = readsFor(programs.slice(0, 1));
    const forty = readsFor(programs);
    // Matched entries are read again to be filed, never once per series.
    expect(one).toBeGreaterThanOrEqual(past.length);
    expect(forty).toBeLessThanOrEqual(past.length * 3);
  });
});
