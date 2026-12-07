import { describe, expect, it } from "vitest";

import { collectPastEventEntries } from "./history";
import {
  eventHistoryLines,
  historySentence,
  hostHistory,
  observedDates,
  organizationEventHistory,
  organizationEventMonths,
  seriesHistory,
} from "./hostHistory";
import { getPublicEvents } from "./publicIndex";
import type { PublishedEvent } from "./schema";
import { listEventSeries, pastBySeries, pastOccurrences } from "./series";

import type { FirstSeenEntries } from "@/changes/firstSeen";

const base = getPublicEvents()[0]!;
const today = "2026-11-17";

function event(
  id: string,
  date: string,
  overrides: Partial<PublishedEvent> = {},
): PublishedEvent {
  return {
    ...base,
    id,
    name: "Startup Coffee",
    host: "BootSector",
    organization: {
      id: "organization:bootsector",
      name: "BootSector",
    } as PublishedEvent["organization"],
    type: "founder meetup",
    audience: "founders",
    relevance: undefined,
    admission: undefined,
    dateOrCadence: `${date} 8:00 AM to 9:00 AM`,
    occurrenceDates: [date],
    rangeEndDate: null,
    venue: "Seneca One",
    place: { id: "place:seneca-one", label: "Seneca One" },
    checkedAt: "2026-11-17T11:00:00.000Z",
    ...overrides,
  };
}

const ended = (host: string, name: string, removedAt: string) => ({
  firstSeenAt: "2026-07-01T11:00:00.000Z",
  removedAt,
  ended: { host, name },
});

describe("observed dates", () => {
  it("counts and dates without naming a cadence", () => {
    expect(
      observedDates(["2026-09-03", "2026-10-01"], ["2026-11-19", "2026-12-03"]),
    ).toEqual({
      pastCount: 2,
      upcomingCount: 2,
      firstDate: "2026-09-03",
      lastPastDate: "2026-10-01",
      nextDate: "2026-11-19",
      everyMonth: { from: "2026-09-03", to: "2026-12-03", months: 4 },
    });
  });

  it("states every month only when no month in the span was missed", () => {
    expect(
      observedDates(["2026-08-05", "2026-10-07"], ["2026-11-19"]).everyMonth,
    ).toBeNull();
    // Two months are too few to say anything about months.
    expect(observedDates(["2026-10-07"], ["2026-11-19"]).everyMonth).toBeNull();
  });
});

describe("history sentence", () => {
  it("reads as observed counts and dates", () => {
    expect(
      historySentence(
        observedDates(
          ["2025-03-04", "2025-04-01", "2025-05-06"],
          ["2025-06-03"],
        ),
        "date",
        "2025-05-20",
      ),
    ).toBe(
      "3 past dates on record since March 2025, with a listed date in every month from March 2025 to June 2025. Next on Jun 3.",
    );
  });

  it("says when the last date was and that none is listed now", () => {
    expect(
      historySentence(observedDates(["2026-09-10"], []), "event", today),
    ).toBe(
      "1 past event on record since September 2026. Last on Sep 10; no date is listed now.",
    );
  });

  it("says nothing when nothing is past", () => {
    expect(historySentence(observedDates([], ["2026-12-01"]), "date")).toBe(
      null,
    );
  });
});

describe("host and series history", () => {
  const events = [
    event("startup-coffee-2026-11-19", "2026-11-19"),
    event("startup-coffee-2026-12-03", "2026-12-03"),
    event("pitch-night-2026-12-10", "2026-12-10", { name: "Pitch Night" }),
    event("lego-club-2026-11-20", "2026-11-20", {
      name: "LEGO Club",
      host: "Buffalo & Erie County Public Library",
      organization: {
        id: "organization:becpl",
        name: "Buffalo & Erie County Public Library",
      } as PublishedEvent["organization"],
    }),
  ];
  const ledger: FirstSeenEntries = {
    // Kept with its host and name when it ended.
    "startup-coffee-2026-10-01": ended(
      "BootSector",
      "Startup Coffee",
      "2026-10-02T11:00:00.000Z",
    ),
    // Folded before hosts were kept: matched through its readable id.
    "startup-coffee-2026-09-03": {
      firstSeenAt: "2026-08-20T11:00:00.000Z",
      removedAt: "2026-09-04T11:00:00.000Z",
    },
    // A program with no date listed now still belongs to the host.
    "demo-day-2026-06-12": ended(
      "BootSector",
      "Demo Day",
      "2026-06-13T11:00:00.000Z",
    ),
    "demo-day-2026-03-13": ended(
      "BootSector",
      "Demo Day",
      "2026-03-14T11:00:00.000Z",
    ),
    "lego-club-2026-10-30": ended(
      "Buffalo & Erie County Public Library",
      "LEGO Club",
      "2026-10-31T11:00:00.000Z",
    ),
  };
  const past = collectPastEventEntries(today, [], ledger);

  it("keeps the host and name the ledger stored for ended events", () => {
    expect(past.find((entry) => entry.id === "demo-day-2026-06-12")).toEqual({
      id: "demo-day-2026-06-12",
      date: "2026-06-12",
      sourceKey: "bootsector|demo day",
      host: "BootSector",
      name: "Demo Day",
    });
  });

  it("records each series from observed dates only", () => {
    const all = listEventSeries(events, today);
    const coffee = all.find((series) => series.name === "Startup Coffee")!;
    expect(seriesHistory(coffee, all, past)).toMatchObject({
      name: "Startup Coffee",
      host: "BootSector",
      path: "/events/series/startup-coffee",
      pastCount: 2,
      upcomingCount: 2,
      firstDate: "2026-09-03",
      nextDate: "2026-11-19",
      everyMonth: { from: "2026-09-03", to: "2026-12-03", months: 4 },
    });
  });

  it("matches every series at once the way it matches one", () => {
    const all = listEventSeries(events, today);
    const matched = pastBySeries(all, past);
    for (const series of all) {
      expect(matched.get(series.key) ?? []).toEqual(
        pastOccurrences(series, all, past),
      );
    }
  });

  it("records the host with past-only programs and without other hosts", () => {
    const record = hostHistory("bootsector", events, today, past)!;
    expect(record).toMatchObject({
      host: "BootSector",
      pastCount: 4,
      upcomingCount: 3,
      firstDate: "2026-03-13",
      lastPastDate: "2026-10-01",
      nextDate: "2026-11-19",
      everyMonth: null,
    });
    expect(
      record.series.map((series) => [
        series.name,
        series.pastCount,
        series.upcomingCount,
        series.path,
      ]),
    ).toEqual([
      ["Startup Coffee", 2, 2, "/events/series/startup-coffee"],
      ["Demo Day", 2, 0, null],
    ]);
    expect(historySentence(record, "event", today)).toBe(
      "4 past events on record since March 2026. Next on Nov 19.",
    );
  });

  it("has no record for a host it never saw", () => {
    expect(hostHistory("Nobody", events, today, past)).toBeNull();
  });

  it("gives an event page its series line, and the host line only when it adds more", () => {
    expect(eventHistoryLines(events[0]!, events, today, past)).toEqual({
      series:
        "2 past dates on record since September 2026, with a listed date in every month from September 2026 to December 2026. Next on Nov 19.",
      host: "4 past events on record since March 2026. Next on Nov 19.",
    });
    // The library has one program, so its host line would repeat the series.
    expect(eventHistoryLines(events[3]!, events, today, past)).toEqual({
      series: "1 past date on record since October 2026. Next on Nov 20.",
      host: null,
    });
  });

  it("gives an Organization page the record of the host its events name", () => {
    expect(
      organizationEventHistory("organization:bootsector", events, today, past),
    ).toBe("4 past events on record since March 2026. Next on Nov 19.");
    expect(
      organizationEventHistory("organization:nobody", events, today, past),
    ).toBeNull();
  });

  it("gives an Organization page the same record by month, gaps kept", () => {
    const months = organizationEventMonths(
      "organization:bootsector",
      events,
      today,
      past,
    );
    expect(months[0]?.month).toBe("2026-03");
    // Every month from the first date on record to the last listed one.
    expect(months).toHaveLength(10);
    expect(months.some((month) => month.past + month.upcoming === 0)).toBe(
      true,
    );
    expect(months.reduce((sum, month) => sum + month.past, 0)).toBe(4);
    expect(months.reduce((sum, month) => sum + month.upcoming, 0)).toBe(3);
    // The latest months only, when the record runs longer than the strip.
    const short = organizationEventMonths(
      "organization:bootsector",
      events,
      today,
      past,
      3,
    );
    expect(short.map((month) => month.month)).toEqual(
      months.slice(-3).map((month) => month.month),
    );
    expect(
      organizationEventMonths("organization:nobody", events, today, past),
    ).toEqual([]);
  });
});
