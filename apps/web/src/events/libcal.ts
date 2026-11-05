import { z } from "zod";

import { eventDescription } from "./description";
import {
  admissionFromCost,
  isCancelledTitle,
  plainText,
  pushFeedEvent,
  wallTime,
} from "./feedRecords";
import { emptyFeedResult, type FeedParseResult } from "./feedResult";
import type { EventFeed } from "./feeds";
import { hostAllowed } from "./sourcePlatforms";

import { todayIso as localDate } from "@/time/buffaloDate";
import { addDays as addDaysIso } from "@/time/buffaloDate";

/**
 * Springshare LibCal's public calendar list: the JSON the library's own
 * calendar page loads, one day at a time. The ICS subscription stops at 500
 * events counted from about a month back, so it never reaches next week for a
 * system this size; the day list has no such cap.
 */

/** The days a LibCal read covers when the feed sets no horizonDays. */
export const LIBCAL_DEFAULT_HORIZON_DAYS = 30;
/** LibCal's own page size limit. */
export const LIBCAL_PAGE_SIZE = 100;
/** A day with more pages than this is not a library calendar. */
export const LIBCAL_MAX_PAGES_PER_DAY = 5;

const Text = z.string().catch("");

export const LibCalEventSchema = z.looseObject({
  id: z.union([z.number(), z.string()]).transform(String),
  title: z.string(),
  url: z.string(),
  startdt: z.string(),
  enddt: Text,
  all_day: z.boolean().catch(false),
  campus: Text,
  online_event: z.boolean().catch(false),
  registration_cost: Text,
  description: Text,
  shortdesc: Text,
  categories_arr: z.array(z.looseObject({ name: Text })).catch([]),
  audiences: z.array(z.looseObject({ name: Text })).catch([]),
});

export const LibCalPageSchema = z.looseObject({
  total_results: z.coerce.number().int().min(0),
  results: z.array(z.unknown()),
});

/** The calendar id the feed URL names (`c=12898`). */
export function libCalCalendarId(feed: EventFeed): string {
  const id = new URL(feed.url).searchParams.get("c");
  if (!id) {
    throw new Error("LibCal feed URL has no calendar id (c=)");
  }
  return id;
}

export function libCalDayUrl(feed: EventFeed, date: string, page: number) {
  const url = new URL(feed.url);
  url.search = "";
  url.searchParams.set("c", libCalCalendarId(feed));
  url.searchParams.set("date", date);
  url.searchParams.set("perpage", String(LIBCAL_PAGE_SIZE));
  url.searchParams.set("page", String(page));
  return url.toString();
}

/** Every day the read covers, today first. */
export function libCalDays(feed: EventFeed, now: Date): string[] {
  const today = localDate(now);
  const count = feed.horizonDays ?? LIBCAL_DEFAULT_HORIZON_DAYS;
  return Array.from({ length: count }, (_, index) => addDaysIso(today, index));
}

export type LibCalPage = z.infer<typeof LibCalPageSchema>;
export type LibCalEventInput = z.input<typeof LibCalEventSchema>;

/** One response body as a day-list page, or a readable error. */
export function readLibCalPage(text: string): LibCalPage {
  const parsed = LibCalPageSchema.safeParse(JSON.parse(text));
  if (!parsed.success) {
    throw new Error("response is not a LibCal event list");
  }
  return parsed.data;
}

/** Pages a day needs, from the first page's total. */
export function libCalPageCount(firstPage: LibCalPage): number {
  return Math.min(
    LIBCAL_MAX_PAGES_PER_DAY,
    Math.max(1, Math.ceil(firstPage.total_results / LIBCAL_PAGE_SIZE)),
  );
}

/** Library audiences, as a sentence reads them ("for children, teens"). */
const AUDIENCE_WORDS = new Map([
  ["adult", "adults"],
  ["all ages", "all ages"],
  ["child", "children"],
  ["family", "families"],
  ["infant", "babies"],
  ["preschool", "preschoolers"],
  ["senior", "seniors"],
  ["teen", "teens"],
  ["toddler", "toddlers"],
  ["young adult", "young adults"],
]);

/** Categories that say nothing about what the event is. */
const GENERIC_CATEGORY = /^(?:other|special event|all ages)$/i;

function libraryType(categories: readonly string[], fallback: string): string {
  const specific = categories.filter((name) => !GENERIC_CATEGORY.test(name));
  if (specific.length === 0) {
    return fallback;
  }
  // LibCal's "Craft/Maker Event" is mostly crafts for kids; "maker" in the
  // type would file storytime crafts under the builder Maker topic.
  return `library ${specific
    .slice(0, 2)
    .join(" and ")
    .toLowerCase()
    .replace(/\bcraft\/maker event\b/, "craft")}`;
}

export function parseLibCalEvents(
  pages: readonly LibCalPage[],
  feed: EventFeed,
  now: Date,
): FeedParseResult {
  const today = localDate(now);
  const result = emptyFeedResult();
  const ids = new Set<string>();
  // A multi-day program appears on every day it spans; it is one event.
  const seen = new Set<string>();
  for (const page of pages) {
    for (const raw of page.results) {
      const parsed = LibCalEventSchema.safeParse(raw);
      if (!parsed.success) {
        result.rejected.push(
          `unreadable event: ${parsed.error.issues[0]?.message ?? "invalid"}`,
        );
        continue;
      }
      const event = parsed.data;
      const key = `${event.id}|${event.startdt}`;
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      const name = plainText(event.title);
      if (isCancelledTitle(name)) {
        result.cancelledCount += 1;
        continue;
      }
      const start = wallTime(event.startdt, event.all_day);
      if (!start) {
        result.rejected.push(`${name}: no readable startdt`);
        continue;
      }
      if (start.date < today) {
        result.pastCount += 1;
        continue;
      }
      if (!hostAllowed(event.url, feed)) {
        result.rejected.push(`${name}: no event URL on an allowed host`);
        continue;
      }
      const categories = event.categories_arr
        .map((category) => plainText(category.name))
        .filter(Boolean);
      const audiences = [
        ...new Set(
          event.audiences
            .map((audience) =>
              AUDIENCE_WORDS.get(plainText(audience.name).toLowerCase()),
            )
            .filter((word): word is string => Boolean(word)),
        ),
      ];
      pushFeedEvent(result, ids, feed, {
        name,
        start,
        end: wallTime(event.enddt, event.all_day),
        venue: event.online_event ? "Online" : plainText(event.campus),
        sourceUrl: event.url,
        type: libraryType(categories, feed.defaults.type),
        audience: audiences.length > 0 ? audiences.join(", ") : undefined,
        admission: admissionFromCost(event.registration_cost),
        description:
          eventDescription(event.description, name) ?? event.shortdesc,
        listing: [
          name,
          categories.join(", "),
          audiences.length > 0 ? `For ${audiences.join(", ")}` : "",
          plainText(event.shortdesc),
        ]
          .filter(Boolean)
          .join("\n"),
        uniqueKey: event.id,
      });
    }
  }
  return result;
}
