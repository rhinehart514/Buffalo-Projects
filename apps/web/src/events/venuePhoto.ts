import { parseLocalEventTiming } from "./eventTiming";
import { eventVenueLabel, findKnownVenue, venueAddress } from "./venues";

import { landmarkPhoto, type PlacePhoto, placePhoto } from "@/places/photos";

/** The venue fields an event really carries, as its source stated them. */
export interface VenueFacts {
  readonly name: string;
  readonly venue: string;
  readonly host: string;
  /** The resolved place, when identity resolution found one. */
  readonly place?: { readonly label: string } | null;
}

const ZOO = /\bbuffalo zoo\b|\b300 parkside ave(?:nue)?\b/iu;
const DOWNTOWN = /\bfountain plaza\b|\bbuffalo place\b/iu;
const MAIN_STREET = /^(\d{1,4})\s+main\s+st(?:reet|\.)?\b/iu;
/** Main Street from the waterfront up through the theater district. */
const DOWNTOWN_MAIN_LAST = 699;

function slug(town: string): string {
  return town
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-|-$/gu, "");
}

/**
 * The photo of where an event happens, matched only on the venue its source
 * named: Shea's Buffalo, the Buffalo Zoo, or downtown (Fountain Plaza, Buffalo
 * Place, Main Street below 700); otherwise the town the address names;
 * otherwise none. Online and undisclosed venues get none.
 */
export function venuePhoto(event: VenueFacts): PlacePhoto | null {
  const label = eventVenueLabel(event.venue, event.name);
  if (!label || label === "Online") {
    return null;
  }
  const texts = [label, event.place?.label ?? ""].filter(Boolean);
  const known = texts
    .map((text) => findKnownVenue(text, event.host))
    .find(Boolean);
  if (known?.name === "Shea's Buffalo") {
    return landmarkPhoto("sheas");
  }
  if (texts.some((text) => ZOO.test(text))) {
    return landmarkPhoto("buffalo-zoo");
  }
  if (texts.some((text) => DOWNTOWN.test(text))) {
    return landmarkPhoto("fountain-plaza");
  }
  const address = venueAddress(label, event.host);
  const main = address.streetAddress
    ? MAIN_STREET.exec(address.streetAddress)
    : null;
  if (
    main &&
    address.addressLocality === "Buffalo" &&
    Number(main[1]) <= DOWNTOWN_MAIN_LAST
  ) {
    return landmarkPhoto("fountain-plaza");
  }
  return address.addressLocality
    ? placePhoto(slug(address.addressLocality))
    : null;
}

/** "Fri, Dec 11", or "Fri, Dec 11, 2027" outside today's year. */
export function eventDayLabel(date: string, today: string): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: date.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
}

/** "7:30 PM" when the source stated a start time for that date, else null. */
export function eventStartLabel(
  dateOrCadence: string,
  date: string,
): string | null {
  const timing = parseLocalEventTiming(dateOrCadence, date);
  if (!timing || timing.startMinutes === null || timing.startDate < date) {
    return null;
  }
  const hour = Math.floor(timing.startMinutes / 60) % 24;
  const minute = timing.startMinutes % 60;
  return `${hour % 12 || 12}${minute ? `:${String(minute).padStart(2, "0")}` : ""} ${hour >= 12 ? "PM" : "AM"}`;
}

/** What the source said about cost, in a word, or null when it was silent. */
export function admissionWord(
  admission: "free" | "paid" | undefined,
): string | null {
  return admission === "free" ? "Free" : admission === "paid" ? "Paid" : null;
}
