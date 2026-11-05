import { JSDOM } from "jsdom";
import { z } from "zod";

import { eventDescription } from "./description";
import { localDateTimeRange, spansDays } from "./feedFormatting";
import { emptyFeedResult, type FeedParseResult } from "./feedResult";
import type { EventFeed } from "./feeds";
import { occurrenceId } from "./identity";
import {
  rememberEventOccurrence,
  occurrenceFromWallTimes,
  eventWallTime,
} from "./occurrence";
import { EventSourceRecordSchema } from "./schema";
import { cleanVenueText } from "./venues";

import {
  todayIso as localDate,
  localWallMinutes,
  addDays,
} from "@/time/buffaloDate";

/**
 * One upcoming event as a Squarespace events page lists it. Squarespace also
 * serves this as `?format=json`, but sites' robots.txt disallows that, so the
 * reader uses the HTML list, where the Google Calendar export link carries the
 * exact UTC start and end.
 */
export const SquarespaceListingSchema = z.object({
  title: z.string().trim().min(1),
  path: z.string().startsWith("/"),
  /** `20260925T140000Z/20260925T160000Z`, or `20260925/20260926` all day. */
  dates: z
    .string()
    .regex(/^\d{8}(T\d{6}Z)?\/\d{8}(T\d{6}Z)?$/, "unreadable export dates"),
  /** The place name the page shows ("WEDI"). */
  address: z.string(),
  /** The street address from the calendar export link; the page hides it behind "(map)". */
  location: z.string().default(""),
  description: z.string(),
});

function text(node: Element | null): string {
  return (node?.textContent ?? "").replace(/\s+/g, " ").trim();
}

/** Reads the raw listings; the shape is checked by the zod schema, not here. */
export function readSquarespaceListings(html: string): unknown[] {
  const { document } = new JSDOM(html).window;
  if (!document.querySelector(".eventlist")) {
    throw new Error("page has no Squarespace event list");
  }
  return [
    ...document.querySelectorAll("article.eventlist-event--upcoming"),
  ].map((article) => {
    const address = article.querySelector(".eventlist-meta-address");
    address?.querySelector(".eventlist-meta-address-maplink")?.remove();
    const google = article
      .querySelector(".eventlist-meta-export-google")
      ?.getAttribute("href");
    return {
      title: text(article.querySelector(".eventlist-title")),
      path:
        article.querySelector(".eventlist-title-link")?.getAttribute("href") ??
        "",
      dates: google ? (new URL(google).searchParams.get("dates") ?? "") : "",
      address: text(address),
      location: google
        ? (new URL(google).searchParams.get("location") ?? "").trim()
        : "",
      description: text(article.querySelector(".eventlist-description")),
    };
  });
}

function exportDate(value: string): { date: Date; allDay: boolean } {
  const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{6})Z)?$/.exec(value);
  if (!match) {
    throw new Error(`Invalid Squarespace export date: ${value}`);
  }
  const [, y, m, d, time] = match;
  if (!time) {
    return { date: new Date(`${y}-${m}-${d}T12:00:00Z`), allDay: true };
  }
  return {
    date: new Date(
      `${y}-${m}-${d}T${time.slice(0, 2)}:${time.slice(2, 4)}:${time.slice(4)}Z`,
    ),
    allDay: false,
  };
}

export function parseSquarespaceEvents(
  html: string,
  feed: EventFeed,
  now: Date,
): FeedParseResult {
  const today = localDate(now);
  const result = emptyFeedResult();
  const ids = new Set<string>();
  for (const raw of readSquarespaceListings(html)) {
    const listing = SquarespaceListingSchema.safeParse(raw);
    if (!listing.success) {
      const title =
        z.object({ title: z.string() }).safeParse(raw).data?.title ||
        "untitled event";
      result.rejected.push(
        `${title}: ${listing.error.issues[0]?.message ?? "invalid listing"}`,
      );
      continue;
    }
    const { title, path, dates, address, location, description } = listing.data;
    const [startText = "", endText = ""] = dates.split("/");
    const start = exportDate(startText);
    const end = exportDate(endText);
    const startDate = localDate(start.date);
    if (startDate < today) {
      result.pastCount += 1;
      continue;
    }
    const id = occurrenceId({
      name: title,
      feedId: feed.id,
      startDate,
      ids,
      collision: "squarespace",
      uniqueKey: path,
    });
    ids.add(id);
    const parsed = EventSourceRecordSchema.safeParse({
      id,
      name: title,
      eventFamily: feed.defaults.eventFamily,
      type: feed.defaults.type,
      status: "upcoming",
      dateOrCadence: start.allDay
        ? startDate
        : localDateTimeRange(start.date, end.date),
      host: feed.organization,
      venue: cleanVenueText([address, location]),
      audience: feed.defaults.audience,
      sourceUrl: new URL(path, feed.url).toString(),
      imagePath: null,
      imageAlt: null,
      imageSourceUrl: null,
      startDate,
      isRecurring: false,
      feedId: feed.id,
      description: eventDescription(description, title),
    });
    if (parsed.success) {
      const sourceStart = start.allDay
        ? { date: startDate, time: null }
        : eventWallTime(start.date);
      const sourceEnd = start.allDay
        ? { date: addDays(localDate(end.date), -1), time: null }
        : eventWallTime(end.date);
      const rangeEndDate =
        !start.allDay &&
        spansDays(
          sourceStart.date,
          sourceEnd.date,
          end.date.getTime() - start.date.getTime(),
          localWallMinutes(start.date),
          localWallMinutes(end.date),
        )
          ? sourceEnd.date
          : null;
      rememberEventOccurrence(
        parsed.data,
        occurrenceFromWallTimes(sourceStart, sourceEnd, { rangeEndDate }),
      );
      result.records.push(parsed.data);
      result.listingText.set(
        id,
        [title, address, description].filter(Boolean).join("\n"),
      );
    } else {
      result.rejected.push(`${title}: ${parsed.error.issues[0]?.message}`);
    }
  }
  return result;
}
