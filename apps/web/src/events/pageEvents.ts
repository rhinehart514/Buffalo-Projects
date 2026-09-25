import { z } from "zod";

import type { EventFeed } from "./feeds";
import type { EventEvidence, FeedParseResult } from "./ics";
import { EventSourceRecordSchema } from "./schema";

import {
  extractFromSource,
  grounded,
  isQuoted,
  type ExtractionCache,
} from "@/services/groundedExtraction";
import type {
  createStructuredResponse,
  TokenUsage,
} from "@/services/openaiClient";

const WEEKDAYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const;
const ORDINAL_WORDS = ["first", "second", "third", "fourth", "fifth"] as const;

const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
  .describe("24-hour local time, HH:MM");

/**
 * What the model may claim about a page. Dates are only ones the page states;
 * a recurring rule is captured as data so code, not the model, computes dates.
 */
export const PageEventsSchema = z.object({
  events: z.array(
    z.object({
      name: grounded(z.string()),
      dates: z
        .array(grounded(z.iso.date().describe("YYYY-MM-DD")))
        .describe("Only dates the page states for this event"),
      monthlyRule: grounded(
        z.object({
          ordinal: z
            .union([
              z.literal(1),
              z.literal(2),
              z.literal(3),
              z.literal(4),
              z.literal(5),
              z.literal(-1),
            ])
            .describe("Week of the month; -1 means the last one"),
          weekday: z.enum(WEEKDAYS),
        }),
      ).describe(
        'A stated monthly pattern such as "third Wednesday of every month"',
      ),
      startTime: grounded(time),
      endTime: grounded(time),
      venue: grounded(z.string()),
      url: grounded(
        z
          .string()
          .describe("The event's own link exactly as written in SOURCE"),
      ),
    }),
  ),
});

export type PageEvents = z.infer<typeof PageEventsSchema>;
type PageEvent = PageEvents["events"][number];

export const PAGE_EVENTS_INSTRUCTIONS = `You extract public events from one web page (SOURCE, Markdown).
Rules:
- Only report what SOURCE states. Use null for anything it does not state; never guess a year, time, or venue.
- Every value needs a quote: an exact, contiguous copy of the SOURCE text that states it.
- Put explicitly stated calendar dates in "dates". Give a date without a year the year that places it in or after CURRENT MONTH, and quote the text as written.
- If SOURCE states a monthly pattern ("first Tuesday of the month", "third Wednesday of every month"), fill monthlyRule and leave "dates" empty unless dates are also stated.
- Skip multi-week courses, fellowships, and programs that run on a range of dates; report only single sessions and monthly patterns.
- For url, copy the event's own link from SOURCE; use null if the event has no link of its own.`;

const dateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function hourLabel(value: string): string {
  const [hours = 0, minutes = 0] = value.split(":").map(Number);
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${String(minutes).padStart(2, "0")} ${hours < 12 ? "AM" : "PM"}`;
}

/** A date quote must at least name the day of the month it claims. */
function quoteNamesDay(date: string, quote: string): boolean {
  const day = Number(date.slice(8, 10));
  return new RegExp(`(^|\\D)0?${day}(st|nd|rd|th)?(\\D|$)`, "i").test(quote);
}

/** A time quote must name the hour it claims, in 12- or 24-hour form. */
function quoteNamesHour(value: string, quote: string): boolean {
  const hours = Number(value.slice(0, 2));
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return new RegExp(`(^|\\D)(0?${hour12}|${hours})(\\D|$)`).test(quote);
}

function quoteNamesRule(
  rule: { ordinal: number; weekday: string },
  quote: string,
): boolean {
  const text = quote.toLowerCase();
  const ordinal =
    rule.ordinal === -1
      ? /\blast\b/.test(text)
      : new RegExp(
          `\\b(${ORDINAL_WORDS[rule.ordinal - 1]}|${rule.ordinal}(st|nd|rd|th))\\b`,
        ).test(text);
  return ordinal && text.includes(rule.weekday);
}

/** Dates in the next `days` days that match "the Nth weekday of the month". */
export function monthlyOccurrences(
  rule: { ordinal: number; weekday: (typeof WEEKDAYS)[number] },
  from: string,
  days: number,
): string[] {
  const weekday = WEEKDAYS.indexOf(rule.weekday);
  const start = new Date(`${from}T12:00:00Z`);
  const end = new Date(start.getTime() + days * 86_400_000);
  const results: string[] = [];
  for (
    let month = new Date(
      Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1, 12),
    );
    month <= end;
    month = new Date(
      Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 1, 12),
    )
  ) {
    const matches: Date[] = [];
    for (
      let day = new Date(month);
      day.getUTCMonth() === month.getUTCMonth();
      day = new Date(day.getTime() + 86_400_000)
    ) {
      if (day.getUTCDay() === weekday) {
        matches.push(day);
      }
    }
    const pick =
      rule.ordinal === -1 ? matches.at(-1) : matches[rule.ordinal - 1];
    if (pick && pick >= start && pick <= end) {
      results.push(pick.toISOString().slice(0, 10));
    }
  }
  return results;
}

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

function resolvedUrl(value: string | null, feed: EventFeed): string {
  if (value) {
    try {
      const url = new URL(value, feed.url);
      if (
        url.protocol === "https:" &&
        feed.allowedHosts.includes(url.hostname)
      ) {
        return url.toString();
      }
    } catch {
      // Fall through to the page itself.
    }
  }
  return feed.url;
}

/**
 * Turns one model answer into records, keeping only what the page supports.
 * Returns human-readable reasons for everything it drops.
 */
export function pageEventsToRecords(
  output: PageEvents,
  source: string,
  feed: EventFeed,
  now: Date,
  horizonDays = 90,
): FeedParseResult {
  const today = dateFormat.format(now);
  const result: FeedParseResult = {
    records: [],
    outOfScopeCount: 0,
    cancelledCount: 0,
    pastCount: 0,
    rejected: [],
  };
  const evidence: Record<string, EventEvidence> = {};
  const quoted = (field: { value: unknown; quote: string | null }) =>
    field.value !== null &&
    field.quote !== null &&
    isQuoted(field.quote, source);

  for (const event of output.events) {
    const label = event.name.value ?? "unnamed event";
    if (!quoted(event.name)) {
      result.rejected.push(`${label}: name is not quoted from the page`);
      continue;
    }
    // Each accepted date keeps the quote that supports it.
    const dates = new Map<string, string>();
    for (const date of event.dates) {
      if (quoted(date) && quoteNamesDay(date.value!, date.quote!)) {
        dates.set(date.value!, date.quote!);
      } else if (date.value !== null) {
        result.rejected.push(
          `${label}: date ${date.value} is not supported by its quote`,
        );
      }
    }
    let recurring = false;
    const rule = event.monthlyRule;
    if (rule.value !== null) {
      if (quoted(rule) && quoteNamesRule(rule.value, rule.quote!)) {
        recurring = true;
        for (const date of monthlyOccurrences(rule.value, today, horizonDays)) {
          if (!dates.has(date)) {
            dates.set(date, rule.quote!);
          }
        }
      } else {
        result.rejected.push(
          `${label}: monthly rule is not supported by its quote`,
        );
      }
    }
    const timeOk = (field: PageEvent["startTime"]) =>
      quoted(field) && quoteNamesHour(field.value!, field.quote!);
    const start = timeOk(event.startTime) ? event.startTime.value : null;
    const end = start && timeOk(event.endTime) ? event.endTime.value : null;
    const venue = quoted(event.venue) ? event.venue.value!.trim() : "";
    const urlQuoted = quoted(event.url);
    const sourceUrl = resolvedUrl(urlQuoted ? event.url.value : null, feed);
    const fieldQuotes: EventEvidence = { name: event.name.quote! };
    if (start) {
      fieldQuotes.startTime = event.startTime.quote!;
    }
    if (end) {
      fieldQuotes.endTime = event.endTime.quote!;
    }
    if (venue) {
      fieldQuotes.venue = event.venue.quote!;
    }
    if (urlQuoted && sourceUrl !== feed.url) {
      fieldQuotes.url = event.url.quote!;
    }

    for (const [date, dateQuote] of [...dates].sort(([a], [b]) =>
      a.localeCompare(b),
    )) {
      if (date < today) {
        result.pastCount += 1;
        continue;
      }
      const times = start
        ? ` ${hourLabel(start)}${end ? ` to ${hourLabel(end)}` : ""}`
        : "";
      const parsed = EventSourceRecordSchema.safeParse({
        id: `${slug(event.name.value!)}-${date}`,
        name: event.name.value!.trim(),
        eventFamily: feed.defaults.eventFamily,
        type: feed.defaults.type,
        status: "upcoming",
        dateOrCadence: `${date}${times}`,
        host: feed.organization,
        venue,
        audience: feed.defaults.audience,
        sourceUrl,
        imagePath: null,
        imageAlt: null,
        imageSourceUrl: null,
        startDate: date,
        isRecurring: recurring,
        feedId: feed.id,
      });
      if (parsed.success) {
        result.records.push(parsed.data);
        evidence[parsed.data.id] = { ...fieldQuotes, date: dateQuote };
      } else {
        result.rejected.push(`${label}: ${parsed.error.issues[0]?.message}`);
      }
    }
    if (dates.size === 0) {
      result.rejected.push(`${label}: no supported date or monthly rule`);
    }
  }
  return { ...result, evidence };
}

export async function extractPageEvents(input: {
  markdown: string;
  feed: EventFeed;
  now: Date;
  cache?: ExtractionCache;
  create?: typeof createStructuredResponse;
}): Promise<{
  result: FeedParseResult;
  cached: boolean;
  usage: TokenUsage | null;
}> {
  // Month precision is enough to resolve year-less dates (earlier days are
  // dropped as past by code) and keeps the cache key stable for a month. It
  // rides with SOURCE so the instruction prefix stays identical across pages.
  const month = dateFormat.format(input.now).slice(0, 7);
  const source = `CURRENT MONTH: ${month}\n\n${input.markdown}`;
  const { output, cached, usage } = await extractFromSource({
    schema: PageEventsSchema,
    schemaName: "page_events_v1",
    instructions: PAGE_EVENTS_INSTRUCTIONS,
    source,
    sourceUrl: input.feed.url,
    cache: input.cache,
    create: input.create,
  });
  return {
    result: pageEventsToRecords(output, input.markdown, input.feed, input.now),
    cached,
    usage,
  };
}
