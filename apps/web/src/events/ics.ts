import ICAL from "ical.js";
import { z } from "zod";

import { eventDescription } from "./description";
import { localDateTimeRange, spansDays } from "./feedFormatting";
import { emptyFeedResult, type FeedParseResult } from "./feedResult";
import type { EventFeed } from "./feeds";
import { occurrenceId } from "./identity";
import {
  rememberEventOccurrence,
  occurrenceFromWallTimes,
  type EventWallTime,
} from "./occurrence";
import { EventSourceRecordSchema } from "./schema";
import { hostAllowed, isMeetupFeed, isLumaFeed } from "./sourcePlatforms";
import {
  isOnline,
  isVenueUnknown,
  VENUE_ON_LUMA,
  VENUE_ON_MEETUP,
  isWnyCoordinate,
  type StatedLocation,
} from "./venues";

import { isWnyLocationText } from "@/jobs/geography";
import {
  addDays,
  todayIso as localDate,
  localWallMinutes,
} from "@/time/buffaloDate";

function dateOrCadence(start: ICAL.Time, stated: ICAL.Time | null): string {
  // ical.js reports the start as the end when DTEND is absent; that states
  // no end at all.
  const end = stated && stated.compare(start) === 0 ? null : stated;
  if (start.isDate) {
    // DTEND of an all-day event is exclusive: 20261023/20261026 is the 23rd-25th.
    if (end?.isDate) {
      const last = end.clone();
      last.adjust(-1, 0, 0, 0);
      const startDate = icalWallDate(start);
      const lastDate = icalWallDate(last);
      return lastDate > startDate ? `${startDate} to ${lastDate}` : startDate;
    }
    return icalWallDate(start);
  }
  if (start.zone?.tzid === "floating") {
    const startLabel = `${icalWallDate(start)} ${icalWallTime(start)}`;
    if (!end) {
      return startLabel;
    }
    const multiDay = spansDays(
      icalWallDate(start),
      icalWallDate(end),
      (end.toUnixTime() - start.toUnixTime()) * 1000,
      start.hour * 60 + start.minute,
      end.hour * 60 + end.minute,
    );
    return multiDay
      ? `${startLabel} to ${icalWallDate(end)} ${icalWallTime(end)}`
      : `${startLabel} to ${icalWallTime(end)}`;
  }
  return localDateTimeRange(start.toJSDate(), end?.toJSDate() ?? null);
}

function icalWallDate(value: ICAL.Time): string {
  return `${String(value.year).padStart(4, "0")}-${String(value.month).padStart(2, "0")}-${String(value.day).padStart(2, "0")}`;
}

function icalWallTime(value: ICAL.Time): string {
  const hour = value.hour % 12 || 12;
  return `${hour}:${String(value.minute).padStart(2, "0")} ${value.hour < 12 ? "AM" : "PM"}`;
}

const NAMED_ENTITIES = new Map([
  ["amp", "&"],
  ["lt", "<"],
  ["gt", ">"],
  ["quot", '"'],
  ["apos", "'"],
  ["nbsp", " "],
]);

/**
 * Some exports (Trumba, 25Live) HTML-escape SUMMARY and LOCATION:
 * "Women&#39;s Hockey", "Science &amp; Math Complex".
 */
export function decodeEntities(value: string): string {
  return value.replace(
    /&(#\d+|#x[0-9a-f]+|[a-z]+);/gi,
    (entity, code: string) => {
      if (code.startsWith("#x") || code.startsWith("#X")) {
        return String.fromCodePoint(parseInt(code.slice(2), 16));
      }
      if (code.startsWith("#")) {
        return String.fromCodePoint(Number(code.slice(1)));
      }
      return NAMED_ENTITIES.get(code.toLowerCase()) ?? entity;
    },
  );
}

/**
 * Luma omits URL and states it in the description instead; Trumba (25Live
 * Publisher) states the event's own page in X-TRUMBA-LINK.
 */
function eventUrl(event: ICAL.Event, feed: EventFeed): string | null {
  const direct = event.component.getFirstPropertyValue("url");
  const trumba = event.component.getFirstPropertyValue("x-trumba-link");
  const candidates = [
    direct === null || direct === undefined ? null : String(direct),
    trumba === null || trumba === undefined ? null : String(trumba),
    ...(event.description?.match(/https:\/\/[^\s\\]+/g) ?? []),
  ];
  return (
    candidates.find(
      (candidate): candidate is string =>
        candidate !== null && hostAllowed(candidate, feed),
    ) ?? null
  );
}

/** Title, categories, and description, minus the calendar's link boilerplate. */
function listingText(event: ICAL.Event): string {
  const categories = event.component
    .getAllProperties("categories")
    .flatMap((property) => property.getValues().map(String))
    .filter(Boolean);
  const description = (event.description ?? "")
    .replace(/View the full event details here:\s*\S+/gi, "")
    .trim();
  return [event.summary, categories.join(", "), description]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join("\n");
}

/**
 * DESCRIPTION minus what each platform adds around the organizer's words:
 * UB's "View the full event details here" link, 25Live's organization and
 * website lines, Luma's update link, address
 * block, and host line (Luma's export carries nothing else), and the group
 * name Meetup puts on the first line.
 */
function icsDescription(event: ICAL.Event, feed: EventFeed): string | null {
  let text = (event.description ?? "")
    .replace(/View the full event details here:\s*\S+/gi, "")
    .replace(/Get up-to-date information at:\s*\S+/gi, "")
    // 25Live's labeled lines ahead of the description itself.
    .replace(/^Organization:[^<\n]*(?:<br\s*\/?>|\n)?/i, "")
    .replace(/Website for more information:\s*[^\s<]+/gi, "");
  if (isLumaFeed(feed)) {
    text = text
      .replace(/(?:^|\n)Address:\n(?:.+\n?)*/g, "\n")
      .replace(/(?:^|\n)Hosted by .*$/g, "");
  }
  if (isMeetupFeed(feed)) {
    text = text.includes("\n") ? text.replace(/^[^\n]*\n/, "") : "";
  }
  return eventDescription(text, event.summary ?? undefined);
}

export interface IcsParseOptions {
  /** Luma's own location type and address, by event id (the UID before "@"). */
  locations?: ReadonlyMap<string, StatedLocation>;
}

const GeoSchema = z.union([
  z.array(z.coerce.number()),
  z.string().transform((text) => text.split(/[;,]/).map(Number)),
]);

function geoOf(component: ICAL.Component): [number, number] | null {
  // ical.js returns GEO as [lat, lon]; a raw value is "lat;lon".
  const parsed = GeoSchema.safeParse(component.getFirstPropertyValue("geo"));
  const pair = parsed.success ? parsed.data : [];
  const [latitude, longitude] = pair;
  return pair.length === 2 &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude)
    ? [latitude!, longitude!]
    : null;
}

/**
 * Where an ICS event happens. A link in LOCATION means online only when the
 * entry has no coordinates: Luma writes its own event URL into LOCATION for
 * in-person events whose address is hidden, and still sends GEO.
 */
function icsLocation(
  component: ICAL.Component,
  location: string,
  feed: EventFeed,
  stated: StatedLocation | undefined,
): StatedLocation & { geo: [number, number] | null } {
  const geo = geoOf(component);
  if (stated) {
    return { ...stated, geo };
  }
  if (/^https?:\/\//i.test(location) && geo) {
    return { online: false, venue: isLumaFeed(feed) ? VENUE_ON_LUMA : "", geo };
  }
  if (!location && isMeetupFeed(feed)) {
    return { online: false, venue: VENUE_ON_MEETUP, geo };
  }
  const online = isOnline(location);
  return { online, venue: online ? "Online" : location, geo };
}

function icalOccurrenceTime(value: ICAL.Time): EventWallTime {
  if (value.isDate || value.zone?.tzid === "floating") {
    return {
      date: icalWallDate(value),
      time: value.isDate
        ? null
        : `${value.hour}:${String(value.minute).padStart(2, "0")}`,
    };
  }
  const date = value.toJSDate();
  const minutes = localWallMinutes(date);
  return {
    date: localDate(date),
    time: `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`,
  };
}

function icsOccurrence(event: ICAL.Event) {
  const start = event.startDate;
  const end =
    event.endDate && event.endDate.compare(start) !== 0 ? event.endDate : null;
  const startWall = icalOccurrenceTime(start);
  if (start.isDate) {
    const last = end?.isDate ? end.clone() : null;
    last?.adjust(-1, 0, 0, 0);
    const lastWall = last ? icalOccurrenceTime(last) : null;
    return occurrenceFromWallTimes(startWall, lastWall, {
      rangeEndDate:
        lastWall && lastWall.date > startWall.date ? lastWall.date : null,
    });
  }
  const endWall = end ? icalOccurrenceTime(end) : null;
  const multiDay =
    end &&
    endWall &&
    spansDays(
      startWall.date,
      endWall.date,
      (end.toUnixTime() - start.toUnixTime()) * 1000,
      start.zone?.tzid === "floating"
        ? start.hour * 60 + start.minute
        : localWallMinutes(start.toJSDate()),
      end.zone?.tzid === "floating"
        ? end.hour * 60 + end.minute
        : localWallMinutes(end.toJSDate()),
    );
  return occurrenceFromWallTimes(startWall, endWall, {
    rangeEndDate: multiDay ? endWall.date : null,
  });
}

function startDateOf(event: ICAL.Event): string {
  const start = event.startDate;
  return start.isDate || start.zone?.tzid === "floating"
    ? icalWallDate(start)
    : localDate(start.toJSDate());
}

export function parseIcsFeed(
  text: string,
  feed: EventFeed,
  now: Date,
  options: IcsParseOptions = {},
): FeedParseResult {
  const calendar = ICAL.Component.fromString(text);
  for (const zone of calendar.getAllSubcomponents("vtimezone")) {
    ICAL.TimezoneService.register(zone);
  }
  const today = localDate(now);
  const result = emptyFeedResult();
  const ids = new Set<string>();
  const components = calendar.getAllSubcomponents("vevent");
  const horizon =
    feed.horizonDays === undefined ? null : addDays(today, feed.horizonDays);
  if (feed.maxEvents !== undefined && components.length >= feed.maxEvents) {
    // A capped feed that still reaches past the horizon lost only events the
    // read would skip anyway; one that stops short may be missing some.
    const last = components
      .map((component) => startDateOf(new ICAL.Event(component)))
      .sort()
      .at(-1);
    if (horizon === null || last === undefined || last <= horizon) {
      throw new Error(
        `feed returned ${components.length} events, its ${feed.maxEvents}-event cap; the list may be truncated`,
      );
    }
  }

  for (const component of components) {
    const event = new ICAL.Event(component);
    const summary = decodeEntities(event.summary ?? "").trim();
    const label = summary || event.uid || "untitled event";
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
    const startDate = startDateOf(event);
    if (startDate < today) {
      result.pastCount += 1;
      continue;
    }
    if (horizon !== null && startDate > horizon) {
      continue;
    }
    const location = decodeEntities(event.location ?? "").trim();
    const uid = (event.uid ?? "").split("@")[0] ?? "";
    const place = icsLocation(
      component,
      location,
      feed,
      options.locations?.get(uid),
    );
    const outOfScope = isVenueUnknown(place.venue)
      ? Boolean(place.geo && !isWnyCoordinate(...place.geo))
      : !isWnyLocationText(place.venue) &&
        !(place.geo && isWnyCoordinate(...place.geo));
    if (feed.scope === "wny-or-online" && !place.online && outOfScope) {
      result.outOfScopeCount += 1;
      continue;
    }
    const sourceUrl = eventUrl(event, feed);
    if (!sourceUrl) {
      result.rejected.push(`${label}: no event URL on an allowed host`);
      continue;
    }

    const id = occurrenceId({
      name: summary,
      feedId: feed.id,
      startDate,
      ids,
      collision: "ics",
      uniqueKey: event.uid,
    });
    ids.add(id);

    const parsed = EventSourceRecordSchema.safeParse({
      id,
      name: summary,
      eventFamily: feed.defaults.eventFamily,
      type: feed.defaults.type,
      status: "upcoming",
      dateOrCadence: dateOrCadence(start, event.endDate ?? null),
      host: feed.organization,
      venue: place.venue,
      audience: feed.defaults.audience,
      sourceUrl,
      imagePath: null,
      imageAlt: null,
      imageSourceUrl: null,
      startDate,
      isRecurring: false,
      feedId: feed.id,
      description: icsDescription(event, feed),
    });
    if (parsed.success) {
      rememberEventOccurrence(parsed.data, icsOccurrence(event));
      result.records.push(parsed.data);
      result.listingText.set(id, listingText(event));
    } else {
      result.rejected.push(`${label}: ${parsed.error.issues[0]?.message}`);
    }
  }
  return result;
}
