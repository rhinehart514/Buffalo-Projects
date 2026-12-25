import { JSDOM } from "jsdom";

import { eventDescription } from "./description";
import { type StatedTime, writeEventWords } from "./eventTiming";
import { type FeedParseResult } from "./feedResult";
import type { EventFeed } from "./feeds";
import { occurrenceId } from "./identity";
import { EventSourceRecordSchema, type EventSourceRecord } from "./schema";

import { minutesIn } from "@/time/buffaloDate";

/**
 * Shared by the readers of JSON event APIs (The Events Calendar, LibCal,
 * Shea's): they all state local wall-clock times and need the same record
 * shape, id scheme, and listing text.
 */

/** Plain text from an API string that may carry HTML or entities ("&#038;"). */
export function plainText(value: string): string {
  return (JSDOM.fragment(`<p>${value}</p>`).textContent ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

export interface WallTime {
  date: string;
  /** "HH:MM" on the Buffalo wall clock; null for an all-day date. */
  time: string | null;
}

/** "2026-10-24 19:30:00" (local, as these APIs state it) to a WallTime. */
export function wallTime(value: string, allDay = false): WallTime | null {
  const match = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}):(\d{2}))?/.exec(
    value.trim(),
  );
  if (!match) {
    return null;
  }
  const [, date, hour, minute] = match;
  return {
    date: date!,
    time: allDay || hour === undefined ? null : `${hour}:${minute}`,
  };
}

/**
 * A local start and end as stated. An end equal to the start, or before it,
 * states no end at all (The Events Calendar repeats the start).
 */
function statedWallTime(start: WallTime, end: WallTime | null): StatedTime {
  const startMinutes = start.time === null ? null : minutesIn(start.time);
  const endMinutes = end?.time ? minutesIn(end.time) : null;
  const laterDay = end !== null && end.date > start.date;
  const endStated =
    startMinutes === null
      ? laterDay
      : endMinutes !== null &&
        (laterDay || (end?.date === start.date && endMinutes > startMinutes));
  return {
    startDate: start.date,
    startMinutes,
    endDate: endStated && laterDay ? end.date : null,
    endMinutes: endStated && startMinutes !== null ? endMinutes : null,
  };
}

/** A local start and end in the words every record keeps. */
export function wallDateOrCadence(
  start: WallTime,
  end: WallTime | null,
): string {
  return writeEventWords(statedWallTime(start, end));
}

/** A stated price: "Free" or "$0" is free, any other amount is paid. */
export function admissionFromCost(
  cost: string,
): EventSourceRecord["admission"] {
  const text = plainText(cost).toLowerCase();
  if (!text) {
    return undefined;
  }
  if (/^(?:free(?: admission| event| entry)?|\$?0(?:\.00)?)$/.test(text)) {
    return "free";
  }
  // "Free – $20" or "free for members" is not a single answer.
  if (/\bfree\b/.test(text)) {
    return undefined;
  }
  return /\$\s*[1-9]/.test(text) ? "paid" : undefined;
}

export interface FeedEventFields {
  name: string;
  start: WallTime;
  end: WallTime | null;
  venue: string;
  sourceUrl: string;
  type?: string;
  audience?: string;
  admission?: EventSourceRecord["admission"];
  /** The source's own description, raw (HTML allowed); absent or empty is null. */
  description?: string | null;
  sourceImageUrl?: string | undefined;
  /** Title, categories, and summary: what the relevance check reads. */
  listing: string;
  /** Distinguishes two same-named events on one day (a matinee and an evening). */
  uniqueKey: string;
}

export function pushFeedEvent(
  result: FeedParseResult,
  ids: Set<string>,
  feed: EventFeed,
  fields: FeedEventFields,
): void {
  const startDate = fields.start.date;
  const id = occurrenceId({
    name: fields.name,
    feedId: feed.id,
    startDate,
    ids,
    collision: "api",
    uniqueKey: fields.uniqueKey,
  });
  const parsed = EventSourceRecordSchema.safeParse({
    id,
    name: fields.name,
    eventFamily: feed.defaults.eventFamily,
    type: fields.type ?? feed.defaults.type,
    status: "upcoming",
    dateOrCadence: wallDateOrCadence(fields.start, fields.end),
    host: feed.organization,
    venue: fields.venue,
    audience: fields.audience ?? feed.defaults.audience,
    sourceUrl: fields.sourceUrl,
    imagePath: null,
    imageAlt: null,
    imageSourceUrl: null,
    sourceImageUrl: fields.sourceImageUrl,
    startDate,
    isRecurring: false,
    feedId: feed.id,
    admission: fields.admission,
    description: eventDescription(fields.description, fields.name),
  });
  if (parsed.success) {
    ids.add(id);
    result.records.push(parsed.data);
    result.listingText.set(id, fields.listing);
  } else {
    result.rejected.push(`${fields.name}: ${parsed.error.issues[0]?.message}`);
  }
}

/** Optional published media/offer links must be HTTPS; never fetch them here. */
export function publishedHttpsUrl(
  value: string | undefined,
): string | undefined {
  if (!value) {
    return undefined;
  }
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password
      ? url.toString()
      : undefined;
  } catch {
    return undefined;
  }
}

/** Titles that announce a cancellation instead of an event. */
export function isCancelledTitle(name: string): boolean {
  return /^\s*(?:\W\s*)?(?:cancel+ed|canceled|postponed)\b/i.test(name);
}
