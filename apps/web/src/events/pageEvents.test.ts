import { z } from "zod";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it, vi } from "vitest";

import type {
  ExtractionCache,
  CachedJsonValue,
  Grounded,
} from "@/services/groundedExtraction";
import type {
  createStructuredResponse,
  StructuredResponseOptions,
} from "@/services/openaiClient";
import { htmlToMarkdown } from "@/services/pageText";

import { EVENT_FEEDS } from "./feeds";
import {
  extractPageEvents,
  monthlyOccurrences,
  pageEventsToRecords,
  type PageEvents,
} from "./pageEvents";

const feed = EVENT_FEEDS.find(
  (candidate) => candidate.id === "page-erie-county-business-events",
)!;
const markdown = htmlToMarkdown(
  readFileSync(
    resolve(process.cwd(), "src/events/__fixtures__/erie-business-events.html"),
    "utf8",
  ),
  feed.url,
);
const NOW = new Date("2026-09-25T12:00:00Z");

const nothing = { value: null, quote: null };
function g<T>(value: T, quote: string): Grounded<T> {
  return { value, quote };
}
type Event = PageEvents["events"][number];
function event(overrides: Partial<Event>): Event {
  return {
    name: nothing,
    dates: [],
    monthlyRule: nothing,
    startTime: nothing,
    endTime: nothing,
    venue: nothing,
    url: nothing,
    ...overrides,
  };
}

/** What a model plausibly returns: mostly right, partly invented. */
const modelAnswer: PageEvents = {
  events: [
    event({
      name: g("Business Law Advice at WEDI", "Business Law Advice at WEDI"),
      monthlyRule: g(
        { ordinal: 1, weekday: "tuesday" },
        "every first Tuesday of the month",
      ),
      startTime: g("12:00", "12pm-2pm"),
      endTime: g("14:00", "12pm-2pm"),
      venue: g("West Side Bazaar", "West Side Bazaar"),
    }),
    event({
      // The rule says Wednesday, but the model claims Thursday.
      name: g(
        "Business Law Advice at the Exchange at Beverly Gray",
        "Business Law Advice at the Exchange at Beverly Gray",
      ),
      monthlyRule: g(
        { ordinal: 3, weekday: "thursday" },
        "Third Wednesday of every month",
      ),
    }),
    event({
      // Invented event: no such text on the page.
      name: g("Founder Pitch Night", "Founder Pitch Night"),
      dates: [g("2026-10-15", "October 15")],
    }),
    event({
      // Real event, but the date quote does not name the claimed day.
      name: g("Virtual Business Law Advice", "Virtual Business Law Advice"),
      dates: [g("2026-10-07", "First Wednesday of every month")],
      startTime: g("10:00", "Appointments from 10am-3pm"),
      endTime: g("16:00", "Appointments from 10am-3pm"),
    }),
  ],
};

describe("page event extraction", () => {
  it("keeps quoted facts, computes rule dates in code, and drops the rest", () => {
    const result = pageEventsToRecords(modelAnswer, markdown, feed, NOW);

    expect(result.records.map((record) => record.dateOrCadence)).toEqual([
      "2026-10-06 12:00 PM to 2:00 PM",
      "2026-11-03 12:00 PM to 2:00 PM",
      "2026-12-01 12:00 PM to 2:00 PM",
    ]);
    expect(result.records[0]).toMatchObject({
      name: "Business Law Advice at WEDI",
      venue: "West Side Bazaar",
      isRecurring: true,
      sourceUrl: feed.url,
      feedId: feed.id,
    });
    expect(result.rejected).toEqual([
      "Business Law Advice at the Exchange at Beverly Gray: monthly rule is not supported by its quote",
      "Business Law Advice at the Exchange at Beverly Gray: no supported date or monthly rule",
      "Founder Pitch Night: name is not quoted from the page",
      "Virtual Business Law Advice: date 2026-10-07 is not supported by its quote",
      "Virtual Business Law Advice: no supported date or monthly rule",
    ]);
  });

  it("drops a time whose quote names a different hour", () => {
    const answer: PageEvents = {
      events: [
        event({
          name: g("Business Law Advice at WEDI", "Business Law Advice at WEDI"),
          monthlyRule: g(
            { ordinal: 1, weekday: "tuesday" },
            "every first Tuesday of the month",
          ),
          startTime: g("09:00", "12pm-2pm"),
        }),
      ],
    };

    const [first] = pageEventsToRecords(answer, markdown, feed, NOW).records;
    expect(first?.dateOrCadence).toBe("2026-10-06");
  });

  it("computes the Nth and last weekday of each month", () => {
    expect(
      monthlyOccurrences(
        { ordinal: 3, weekday: "wednesday" },
        "2026-09-25",
        70,
      ),
    ).toEqual(["2026-10-21", "2026-11-18"]);
    expect(
      monthlyOccurrences({ ordinal: -1, weekday: "friday" }, "2026-09-01", 40),
    ).toEqual(["2026-09-25"]);
  });

  it("serves a repeat extraction from the cache without calling the model", async () => {
    const store = new Map<string, CachedJsonValue>();
    const cache: ExtractionCache = {
      read: async (key) => store.get(key),
      write: async (key, value) => {
        store.set(key, z.json().parse(value));
      },
    };
    const create = vi.fn(async <T>(options: StructuredResponseOptions<T>) => ({
      output: options.schema.parse(modelAnswer),
      usage: {
        inputTokens: 1,
        outputTokens: 1,
        totalTokens: 2,
        model: "gpt-5.6-luna" as const,
      },
    })) satisfies typeof createStructuredResponse;

    const first = await extractPageEvents({
      markdown,
      feed,
      now: NOW,
      cache,
      create,
    });
    const second = await extractPageEvents({
      markdown,
      feed,
      now: NOW,
      cache,
      create,
    });

    expect(create).toHaveBeenCalledTimes(1);
    expect(first.cached).toBe(false);
    expect(second.cached).toBe(true);
    expect(second.result.records).toEqual(first.result.records);
  });
});
