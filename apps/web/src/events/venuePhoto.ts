import { parseLocalEventTiming } from "./eventTiming";
import { eventVenueLabel, findKnownVenue } from "./venues";

import { landmarkPhoto, type PlacePhoto } from "@/places/photos";

/** The venue fields an event really carries, as its source stated them. */
export interface VenueFacts {
  readonly name: string;
  readonly venue: string;
  readonly host: string;
  /** The resolved place, when identity resolution found one. */
  readonly place?: { readonly label: string } | null;
}

const ZOO = /\bbuffalo zoo\b|\b300 parkside ave(?:nue)?\b/iu;
const FOUNTAIN_PLAZA = /\bfountain plaza\b/iu;

/**
 * The photo of where an event happens, matched only on the venue its source
 * named: Shea's Buffalo, the Buffalo Zoo or Fountain Plaza. Any other venue
 * gets none, since a picture of its town isn't a picture of the event.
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
  if (texts.some((text) => FOUNTAIN_PLAZA.test(text))) {
    return landmarkPhoto("fountain-plaza");
  }
  return null;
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
