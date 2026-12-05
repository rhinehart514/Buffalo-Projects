import { parseLocalEventTiming, statesEndTime } from "./eventTiming";
import { eventLocation, hasPhysicalVenue } from "./venues";

import { BUFFALO_TIME_ZONE } from "@/time/buffaloDate";

/**
 * Listings have no access field, so restriction is read from the host's own
 * words in the venue, type, audience, or name: "invite-only", "Private",
 * "member networking event", "accepted founders". "Community members" alone
 * describes who comes, not who may.
 */
const RESTRICTED_ACCESS =
  /\b(?:invite[- ]only|invitation[- ]only|by invitation|members?[- ]only|member networking|private|closed to the public|accepted (?:founders|teams|participants|startups))\b/iu;
export interface EventStructuredDataInput {
  readonly pageUrl: string;
  readonly name: string;
  /** The source's own description when it has one, else a summary. */
  readonly description: string;
  readonly venue: string;
  /** The listing's host, which decides generic venue names ("Ice Arena"). */
  readonly host?: string | undefined;
  readonly dateOrCadence: string;
  /** The occurrence the page is about; null when none is upcoming. */
  readonly upcomingDate: string | null;
  /** Where people register: the organizer's own page. */
  readonly registrationUrl: string;
  readonly imageUrl: string | null;
  /** Only what the source stated; absent when it was silent on cost. */
  readonly admission?: "free" | "paid" | undefined;
  /** The listing's own type and audience wording, read for access limits. */
  readonly type: string;
  readonly audience: string;
  readonly organizer: {
    readonly "@id"?: string;
    readonly name: string;
    readonly url: string;
  };
}

/** "-04:00" for a Buffalo wall-clock date, so Google reads local time. */
function buffaloOffset(date: string): string {
  const name = new Intl.DateTimeFormat("en-US", {
    timeZone: BUFFALO_TIME_ZONE,
    timeZoneName: "longOffset",
  })
    .formatToParts(new Date(`${date}T12:00:00Z`))
    .find((part) => part.type === "timeZoneName")?.value;
  return name?.replace("GMT", "") || "-05:00";
}

function dateTime(date: string, minutes: number | null): string {
  if (minutes === null) {
    return date;
  }
  const hours = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mins = String(minutes % 60).padStart(2, "0");
  return `${date}T${hours}:${mins}:00${buffaloOffset(date)}`;
}

/** True when the listing's own words limit who may attend. */
export function isRestrictedEvent(
  input: Pick<EventStructuredDataInput, "name" | "venue" | "type" | "audience">,
): boolean {
  return [input.name, input.venue, input.type, input.audience].some((text) =>
    RESTRICTED_ACCESS.test(text),
  );
}

/**
 * Price facts the source stated. A free event gets a $0 Offer, which Google
 * reads as free; a paid one only says so, since no source here states the
 * amount. Silence states nothing.
 */
function admissionFields(
  admission: EventStructuredDataInput["admission"],
  url: string,
) {
  if (admission === "free") {
    return {
      isAccessibleForFree: true,
      offers: {
        "@type": "Offer",
        price: 0,
        priceCurrency: "USD",
        url,
      },
    };
  }
  return admission === "paid" ? { isAccessibleForFree: false } : {};
}

/**
 * Google's Event rich result reads this. Since June 2025 it covers only
 * in-person events open to the public, at a dated occurrence. Undated,
 * online-only, undisclosed-venue, and invite- or member-only listings get no
 * Event node; their pages still describe them.
 */
export function eventStructuredData(input: EventStructuredDataInput) {
  const timing = parseLocalEventTiming(input.dateOrCadence, input.upcomingDate);
  if (
    !input.upcomingDate ||
    !timing ||
    !hasPhysicalVenue(input.venue) ||
    isRestrictedEvent(input)
  ) {
    return null;
  }
  const endStated = statesEndTime(input.dateOrCadence);
  // A date range without times; a timed start with no stated end has none.
  const multiDay =
    timing.startMinutes === null && timing.endDate !== timing.startDate;
  return {
    "@type": "Event",
    "@id": `${input.pageUrl}#event`,
    name: input.name,
    description: input.description,
    startDate: dateTime(timing.startDate, timing.startMinutes),
    endDate: endStated
      ? dateTime(timing.endDate, timing.endMinutes)
      : multiDay
        ? timing.endDate
        : undefined,
    eventStatus: "https://schema.org/EventScheduled",
    ...eventLocation(input.venue, input.registrationUrl, input.host),
    organizer: { "@type": "Organization", ...input.organizer },
    ...admissionFields(input.admission, input.registrationUrl),
    url: input.registrationUrl,
    image: input.imageUrl ? [input.imageUrl] : undefined,
  };
}

export interface EndedEventStructuredDataInput {
  readonly pageUrl: string;
  readonly name: string;
  /** The source's own description when it was kept, else a sentence of the facts below. */
  readonly description: string;
  readonly host: string;
  readonly venue: string;
  /** The day it took place. The source's start time was not kept. */
  readonly date: string;
  /** The organizer's page, when it was kept. */
  readonly sourceUrl: string | null;
  readonly organizer?: EventStructuredDataInput["organizer"] | undefined;
}

/**
 * An event that already happened. The start date stays in the past. Its
 * status is EventScheduled, Google's default when the field is absent: an
 * event its source withdrew or cancelled before its date has no ended page,
 * so every page here is one that stayed listed through its date. Without an
 * in-person venue there is no Event node, as for upcoming events.
 */
export function endedEventStructuredData(input: EndedEventStructuredDataInput) {
  if (!hasPhysicalVenue(input.venue)) {
    return null;
  }
  const url = input.sourceUrl ?? input.pageUrl;
  const organizer = input.organizer ?? {
    name: input.host,
    url: input.sourceUrl ?? undefined,
  };
  return {
    "@type": "Event",
    "@id": `${input.pageUrl}#event`,
    name: input.name,
    description: input.description,
    startDate: input.date,
    eventStatus: "https://schema.org/EventScheduled",
    ...eventLocation(input.venue, url, input.host),
    organizer: { "@type": "Organization", ...organizer },
    url: input.pageUrl,
  };
}
