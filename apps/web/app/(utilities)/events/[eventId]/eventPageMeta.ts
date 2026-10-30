import {
  addressLine,
  eventVenueLabel,
  venueAddress,
} from "@/events/eventStructuredData";
import type { EventSourceRecord } from "@/events/schema";
import { eventTimeLabel } from "@/events/topics";
import { findKnownVenue, isVenueUnknown } from "@/events/venues";
import { metaDescription, TITLE_LIMIT } from "@/lib/searchSnippet";

/** UB athletics names start with their own date: "10/30 12:30 PM …". */
const DATE_PREFIX =
  /^\s*\d{1,2}\/\d{1,2}(?:\/\d{2,4})?(?:\s+\d{1,2}(?::\d{2})?\s*(?:AM|PM))?\s+/iu;
/** Venue text that names no place a searcher would type. */
const NOT_A_PLACE =
  /^(?:online|offsite|tba|tbd|multiple|different|various|web directory)\b|shared with registered participants/iu;
const STREET_FIRST = /^\d+[A-Za-z]?\s+\S/u;

export interface EventTitleInput {
  readonly name: string;
  readonly venue: string;
  readonly host: string;
  /** The occurrence the page is about: the next one, else the first. */
  readonly date: string | null;
  readonly today: string;
}

/** The event's name without a date prefix its source added. */
export function cleanEventName(name: string): string {
  const cleaned = name.replace(DATE_PREFIX, "").trim();
  return cleaned || name.trim();
}

/**
 * The venue as people search it: a known venue's short name ("Kenmore
 * Library", "Shea's Buffalo"), else the first part of the published venue
 * when it names a place rather than a street. Null for online, undisclosed,
 * or unknown venues.
 */
export function titleVenue(venue: string, host: string): string | null {
  const known = findKnownVenue(venue, host);
  if (known) {
    return known.shortName;
  }
  const label = eventVenueLabel(venue, "");
  if (!label || label === "Online" || isVenueUnknown(label)) {
    return null;
  }
  const first = label.split(/,|\s\/\s/u)[0]?.trim() ?? "";
  if (!first || STREET_FIRST.test(first) || NOT_A_PLACE.test(first)) {
    return null;
  }
  return first;
}

/** "Dec 12", with the year when it isn't this year's. */
export function shortEventDate(date: string, today: string): string {
  const value = new Date(`${date}T12:00:00Z`);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: date.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
    timeZone: "UTC",
  }).format(value);
}

/** "Saturday, November 14, 2026". */
export function longEventDate(date: string): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
}

function cutToWords(text: string, limit: number): string {
  if (text.length <= limit) {
    return text;
  }
  const head = text.slice(0, limit - 1);
  const space = head.lastIndexOf(" ");
  const cut = space > limit / 2 ? head.slice(0, space) : head;
  return `${cut.replace(/[\s,;:–—-]+$/u, "")}…`;
}

/**
 * The search title: what people type to find an event. "The Nutcracker at
 * Shea's Buffalo, Dec 12". Past 60 characters it tries, in order: name
 * and venue, name and date, the name alone; then it cuts the name on a word.
 */
export function eventPageTitle(input: EventTitleInput): string {
  const name = cleanEventName(input.name);
  const venue = titleVenue(input.venue, input.host);
  const named =
    venue && !name.toLowerCase().includes(venue.toLowerCase())
      ? `${name} at ${venue}`
      : name;
  const date = input.date ? shortEventDate(input.date, input.today) : null;
  const candidates = [
    date ? `${named}, ${date}` : named,
    named,
    date ? `${name}, ${date}` : name,
    name,
  ];
  const fits = candidates.find((candidate) => candidate.length <= TITLE_LIMIT);
  if (fits) {
    return fits;
  }
  const suffix = date ? `, ${date}` : "";
  return `${cutToWords(name, TITLE_LIMIT - suffix.length)}${suffix}`;
}

/** The record's own description, once ingestion carries one. */
export function sourceDescription(
  record: Pick<EventSourceRecord, "description">,
): string | null {
  return record.description?.replace(/\s+/gu, " ").trim() || null;
}

export interface EventPlace {
  /** The venue as published, or "Online". */
  readonly label: string;
  /** "160 Delaware Rd., Kenmore, NY 14217"; null without a street. */
  readonly address: string | null;
  readonly town: string | null;
  /** A map search for the address or venue; null for online events. */
  readonly mapUrl: string | null;
}

/** The venue with whatever address is known for it. */
export function eventPlace(
  venue: string,
  name: string,
  host: string,
): EventPlace | null {
  const label = eventVenueLabel(venue, name);
  if (!label) {
    return null;
  }
  if (label === "Online" || isVenueUnknown(label)) {
    return { label, address: null, town: null, mapUrl: null };
  }
  const postal = venueAddress(label, host);
  const address = addressLine(postal);
  const town = postal.addressLocality ?? null;
  const query = address
    ? `${titleVenue(label, host) ?? label}, ${address}`
    : NOT_A_PLACE.test(label)
      ? null
      : `${label}, NY`;
  return {
    label,
    address,
    town,
    mapUrl: query
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
      : null,
  };
}

export interface EventMetaInput {
  readonly name: string;
  readonly venue: string;
  readonly host: string;
  readonly dateOrCadence: string;
  readonly date: string | null;
  /** Readable schedule wording for undated listings. */
  readonly schedule: string;
  readonly admission?: "free" | "paid" | undefined;
  readonly description: string | null;
}

/**
 * Date, time, venue and town, host, and price when stated, then the source's
 * own description; at most 160 characters.
 */
export function eventMetaDescription(input: EventMetaInput): string {
  const time = input.date
    ? eventTimeLabel(input.dateOrCadence, input.date)
    : null;
  const when = input.date
    ? `${longEventDate(input.date)}${time ? `, ${time}` : ""}`
    : input.schedule;
  const place = eventPlace(input.venue, input.name, input.host);
  const where = !place
    ? ""
    : place.label === "Online"
      ? ", online"
      : ` at ${place.address ? `${titleVenue(place.label, input.host) ?? place.label}, ${place.address}` : place.label}`;
  const price =
    input.admission === "free"
      ? " Free."
      : input.admission === "paid"
        ? " Paid admission."
        : "";
  return metaDescription(
    `${when}${where}. Hosted by ${input.host}.${price}${input.description ? ` ${input.description}` : ""}`,
  );
}
