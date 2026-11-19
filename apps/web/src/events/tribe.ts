import { z } from "zod";

import { descriptionText, eventDescription } from "./description";
import {
  admissionFromCost,
  isCancelledTitle,
  plainText,
  pushFeedEvent,
  publishedHttpsUrl,
  type WallTime,
  wallTime,
} from "./feedRecords";
import { emptyFeedResult, type FeedParseResult } from "./feedResult";
import type { EventFeed } from "./feeds";
import { hostAllowed } from "./sourcePlatforms";
import { cleanVenueText } from "./venues";

import { isWnyLocationText } from "@/jobs/geography";
import {
  BUFFALO_TIME_ZONE as EVENT_TIME_ZONE,
  todayIso as localDate,
} from "@/time/buffaloDate";
import { addDays as addDaysIso } from "@/time/buffaloDate";

/**
 * The Events Calendar (WordPress "tribe" plugin) publishes a documented,
 * public REST API at /wp-json/tribe/events/v1/events. Many Buffalo venues and
 * museums run it, so one reader covers all of them.
 */

/**
 * How far ahead a Tribe feed reads when the feed sets no horizonDays. Search
 * finds event pages weeks ahead, so the read reaches a season, not a month.
 */
export const TRIBE_DEFAULT_HORIZON_DAYS = 90;
/** Pages per read; 50 events each. */
export const TRIBE_MAX_PAGES = 8;

const Text = z.string().catch("");

const TribeVenueSchema = z
  .looseObject({
    venue: Text,
    address: Text,
    city: Text,
    state: Text,
    zip: Text,
  })
  // The API sends [] for an event with no venue.
  .or(z.array(z.unknown()).transform(() => null))
  .nullable()
  .catch(null);

export const TribeEventSchema = z.looseObject({
  id: z.union([z.number(), z.string()]),
  url: z.string(),
  title: z.string(),
  start_date: z.string(),
  end_date: z.string().catch(""),
  utc_start_date: z.string().catch(""),
  utc_end_date: z.string().catch(""),
  all_day: z.boolean().catch(false),
  timezone: z.string().catch(""),
  cost: Text,
  description: Text,
  excerpt: Text,
  image: z.looseObject({ url: Text }).nullable().optional().catch(undefined),
  categories: z.array(z.looseObject({ name: Text })).catch([]),
  venue: TribeVenueSchema.optional(),
});

export const TribePageSchema = z.looseObject({
  events: z.array(z.unknown()),
  next_rest_url: z.string().optional(),
});

export type TribePage = z.infer<typeof TribePageSchema>;
export type TribeEventInput = z.input<typeof TribeEventSchema>;

export function readTribePage(text: string): TribePage {
  const parsed = TribePageSchema.safeParse(JSON.parse(text));
  if (!parsed.success) {
    throw new Error("response is not an Events Calendar event list");
  }
  return parsed.data;
}

/** The first page's URL: the feed's window, unless robots.txt forbids queries. */
export function tribeFirstPageUrl(
  feed: Pick<EventFeed, "url" | "firstPageOnly" | "horizonDays">,
  now: Date,
): string {
  if (feed.firstPageOnly) {
    return feed.url;
  }
  const today = localDate(now);
  const url = new URL(feed.url);
  url.searchParams.set("start_date", today);
  url.searchParams.set(
    "end_date",
    `${addDaysIso(today, feed.horizonDays ?? TRIBE_DEFAULT_HORIZON_DAYS)} 23:59:59`,
  );
  url.searchParams.set("per_page", "50");
  return url.toString();
}

/** A UTC "YYYY-MM-DD HH:MM:SS" as a Buffalo wall time. */
function utcToWall(value: string): WallTime | null {
  const date = new Date(`${value.trim().replace(" ", "T")}Z`);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: EVENT_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
  return { date: localDate(date), time };
}

/**
 * Tribe states local times in the site's zone. A site set to another zone
 * still states UTC, so those times are converted instead of trusted.
 */
function eventTimes(
  event: z.infer<typeof TribeEventSchema>,
): { start: WallTime; end: WallTime | null } | null {
  const local = !event.timezone || event.timezone === EVENT_TIME_ZONE;
  if (local || event.all_day) {
    const start = wallTime(event.start_date, event.all_day);
    return start
      ? { start, end: wallTime(event.end_date, event.all_day) }
      : null;
  }
  const start = utcToWall(event.utc_start_date);
  return start ? { start, end: utcToWall(event.utc_end_date) } : null;
}

/**
 * The event's body. Venues put ticket buttons and on-sale notices above the
 * organizer's own words; when the excerpt skips such a notice, the body
 * starts where the excerpt does. The excerpt alone when the body is empty.
 */
function tribeDescription(
  event: z.infer<typeof TribeEventSchema>,
  name: string,
): string | null {
  const body = descriptionText(event.description, name);
  const excerpt = descriptionText(event.excerpt, name);
  if (!body || !excerpt) {
    return eventDescription(body ?? excerpt);
  }
  const start = body.indexOf(excerpt.slice(0, 40));
  const skipped = start > 0 ? body.slice(0, start) : "";
  return eventDescription(
    /\b(?:tickets?|on sale|presale|box office)\b/i.test(skipped)
      ? body.slice(start)
      : body,
  );
}

export function parseTribeEvents(
  pages: readonly TribePage[],
  feed: EventFeed,
  now: Date,
): FeedParseResult {
  const today = localDate(now);
  const result = emptyFeedResult();
  const ids = new Set<string>();
  const seen = new Set<string>();
  for (const page of pages) {
    for (const raw of page.events) {
      const parsed = TribeEventSchema.safeParse(raw);
      if (!parsed.success) {
        result.rejected.push(
          `unreadable event: ${parsed.error.issues[0]?.message ?? "invalid"}`,
        );
        continue;
      }
      const event = parsed.data;
      const name = plainText(event.title);
      const key = `${event.id}|${event.start_date}`;
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      if (isCancelledTitle(name)) {
        result.cancelledCount += 1;
        continue;
      }
      const categories = event.categories
        .map((category) => plainText(category.name))
        .filter(Boolean);
      if (
        feed.includeCategories &&
        !feed.includeCategories.some((wanted) =>
          categories.some(
            (name) => name.toLowerCase() === wanted.toLowerCase(),
          ),
        )
      ) {
        // Board meetings and court dates share the village's calendar.
        result.notRelevantCount += 1;
        continue;
      }
      const times = eventTimes(event);
      if (!times) {
        result.rejected.push(`${name}: no readable start_date`);
        continue;
      }
      if (times.start.date < today) {
        result.pastCount += 1;
        continue;
      }
      const venue = event.venue
        ? cleanVenueText([
            plainText(event.venue.venue),
            plainText(event.venue.address),
            event.venue.city,
            event.venue.state,
            event.venue.zip,
          ])
        : "";
      const place = venue || feed.defaultVenue || "";
      if (
        feed.scope === "wny-or-online" &&
        place &&
        !isWnyLocationText(place)
      ) {
        result.outOfScopeCount += 1;
        continue;
      }
      if (!hostAllowed(event.url, feed)) {
        result.rejected.push(`${name}: no event URL on an allowed host`);
        continue;
      }
      pushFeedEvent(result, ids, feed, {
        name,
        ...times,
        venue: place,
        sourceUrl: event.url,
        admission: admissionFromCost(event.cost),
        description: tribeDescription(event, name),
        sourceImageUrl: publishedHttpsUrl(event.image?.url),
        listing: [name, categories.join(", "), plainText(event.excerpt)]
          .filter(Boolean)
          .join("\n"),
        uniqueKey: `${event.id}-${times.start.time ?? ""}`,
      });
    }
  }
  return result;
}
