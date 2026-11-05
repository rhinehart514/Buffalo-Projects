import { JSDOM } from "jsdom";

import { eventDescription } from "./description";
import { type FeedParseResult } from "./feedResult";
import type { EventFeed } from "./feeds";
import { occurrenceId } from "./identity";
import { rememberEventOccurrence, occurrenceFromWallTimes } from "./occurrence";
import { EventSourceRecordSchema, type EventSourceRecord } from "./schema";

import { clockLabel } from "@/time/buffaloDate";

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
 * The curated CSV phrasing for local wall times: "2026-10-24 7:30 PM",
 * "… to 9:30 PM", "2026-10-24 to 2026-10-26" for all-day ranges. An end
 * equal to the start states no end at all (The Events Calendar repeats it).
 */
export function wallDateOrCadence(
  start: WallTime,
  end: WallTime | null,
): string {
  // An end equal to the start, or before it, states no end at all.
  const stated =
    end !== null &&
    (end.date > start.date ||
      (end.date === start.date &&
        end.time !== null &&
        start.time !== null &&
        end.time > start.time))
      ? end
      : null;
  if (start.time === null) {
    return stated && stated.date > start.date
      ? `${start.date} to ${stated.date}`
      : start.date;
  }
  const startLabel = `${start.date} ${clockLabel(start.time)}`;
  if (stated === null || stated.time === null) {
    return startLabel;
  }
  return stated.date > start.date
    ? `${startLabel} to ${stated.date} ${clockLabel(stated.time)}`
    : `${startLabel} to ${clockLabel(stated.time)}`;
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
  /** Title, categories, and summary: what the relevance check reads. */
  listing: string;
  /** Distinguishes two same-named events on one day (a matinee and an evening). */
  uniqueKey: string;
}

/** Validates one event into the feed result, or records why it can't be. */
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
    startDate,
    isRecurring: false,
    feedId: feed.id,
    admission: fields.admission,
    description: eventDescription(fields.description, fields.name),
  });
  if (parsed.success) {
    ids.add(id);
    const end =
      fields.end &&
      (fields.end.date > fields.start.date ||
        (fields.end.date === fields.start.date &&
          fields.end.time !== null &&
          fields.start.time !== null &&
          fields.end.time > fields.start.time))
        ? fields.end
        : null;
    const rangeEndDate =
      end &&
      end.date > fields.start.date &&
      (fields.start.time === null || end.time !== null)
        ? end.date
        : null;
    rememberEventOccurrence(
      parsed.data,
      occurrenceFromWallTimes(fields.start, end, { rangeEndDate }),
    );
    result.records.push(parsed.data);
    result.listingText.set(id, fields.listing);
  } else {
    result.rejected.push(`${fields.name}: ${parsed.error.issues[0]?.message}`);
  }
}

/** Titles that announce a cancellation instead of an event. */
export function isCancelledTitle(name: string): boolean {
  return /^\s*(?:\W\s*)?(?:cancel+ed|canceled|postponed)\b/i.test(name);
}
