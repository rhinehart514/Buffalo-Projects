import ICAL from "ical.js";

import type { EventFeed } from "./feeds";
import { EventSourceRecordSchema, type EventSourceRecord } from "./schema";

import { isWnyLocationText } from "@/jobs/geography";

export const EVENT_TIME_ZONE = "America/New_York";

export interface FeedParseResult {
  records: EventSourceRecord[];
  outOfScopeCount: number;
  cancelledCount: number;
  pastCount: number;
  /** Events the reader cannot represent yet, with the reason. */
  rejected: string[];
  /**
   * For AI-read records only: record id to the page text behind each field,
   * so a person can check the model's reading before approving a source.
   */
  evidence?: Record<string, EventEvidence>;
}

export type EventEvidence = Partial<
  Record<"name" | "date" | "startTime" | "endTime" | "venue" | "url", string>
>;

const dateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: EVENT_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const timeFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: EVENT_TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
});

export function localDate(date: Date): string {
  return dateFormat.format(date);
}

/** Matches the curated CSV phrasing: "2026-09-29 4:30 PM to 6:00 PM". */
function dateOrCadence(start: ICAL.Time, end: ICAL.Time | null): string {
  if (start.isDate) {
    return localDate(start.toJSDate());
  }
  return dateTimeRange(start.toJSDate(), end?.toJSDate() ?? null);
}

/** "2026-09-29 4:30 PM to 6:00 PM" in Buffalo time. */
export function dateTimeRange(start: Date, end: Date | null): string {
  const range = end
    ? `${timeFormat.format(start)} to ${timeFormat.format(end)}`
    : timeFormat.format(start);
  return `${localDate(start)} ${range}`;
}

export function eventSlug(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

export function hostAllowed(url: string, feed: EventFeed): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      feed.allowedHosts.includes(parsed.hostname)
    );
  } catch {
    return false;
  }
}

/** Luma omits URL and states it in the description instead. */
function eventUrl(event: ICAL.Event, feed: EventFeed): string | null {
  const direct = event.component.getFirstPropertyValue("url");
  const candidates = [
    typeof direct === "string" ? direct : null,
    ...(event.description?.match(/https:\/\/[^\s\\]+/g) ?? []),
  ];
  return (
    candidates.find(
      (candidate): candidate is string =>
        candidate !== null && hostAllowed(candidate, feed),
    ) ?? null
  );
}

/** Meetup omits LOCATION entirely, so an empty location is unknown, not online. */
export function isOnline(location: string): boolean {
  return (
    /^https?:\/\//i.test(location) ||
    /\b(?:online|virtual|zoom)\b/i.test(location)
  );
}

export function parseIcsFeed(
  text: string,
  feed: EventFeed,
  now: Date,
): FeedParseResult {
  const calendar = ICAL.Component.fromString(text);
  for (const zone of calendar.getAllSubcomponents("vtimezone")) {
    ICAL.TimezoneService.register(zone);
  }
  const today = localDate(now);
  const result: FeedParseResult = {
    records: [],
    outOfScopeCount: 0,
    cancelledCount: 0,
    pastCount: 0,
    rejected: [],
  };
  const ids = new Set<string>();

  for (const component of calendar.getAllSubcomponents("vevent")) {
    const event = new ICAL.Event(component);
    const label = event.summary || event.uid || "untitled event";
    if (
      String(component.getFirstPropertyValue("status")).toUpperCase() ===
      "CANCELLED"
    ) {
      result.cancelledCount += 1;
      continue;
    }
    if (event.isRecurring()) {
      result.rejected.push(`${label}: recurring events are not expanded`);
      continue;
    }
    const start = event.startDate;
    const startDate = localDate(start.toJSDate());
    if (startDate < today) {
      result.pastCount += 1;
      continue;
    }
    const location = (event.location ?? "").trim();
    const online = isOnline(location);
    if (
      feed.scope === "wny-or-online" &&
      location &&
      !online &&
      !isWnyLocationText(location)
    ) {
      result.outOfScopeCount += 1;
      continue;
    }
    const sourceUrl = eventUrl(event, feed);
    if (!sourceUrl) {
      result.rejected.push(`${label}: no event URL on an allowed host`);
      continue;
    }

    const baseId = `${eventSlug(event.summary) || feed.id}-${startDate}`;
    const id = ids.has(baseId)
      ? `${baseId}-${eventSlug(event.uid).slice(-8)}`
      : baseId;
    ids.add(id);

    const parsed = EventSourceRecordSchema.safeParse({
      id,
      name: event.summary.trim(),
      eventFamily: feed.defaults.eventFamily,
      type: feed.defaults.type,
      status: "upcoming",
      dateOrCadence: dateOrCadence(start, event.endDate ?? null),
      host: feed.organization,
      venue: online ? "Online" : location,
      audience: feed.defaults.audience,
      sourceUrl,
      imagePath: null,
      imageAlt: null,
      imageSourceUrl: null,
      startDate,
      isRecurring: false,
      feedId: feed.id,
    });
    if (parsed.success) {
      result.records.push(parsed.data);
    } else {
      result.rejected.push(`${label}: ${parsed.error.issues[0]?.message}`);
    }
  }
  return result;
}
