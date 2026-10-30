import { parseLocalEventTiming, statesEndTime } from "./eventTiming";
import { cityForZip, findKnownVenue } from "./venues";

import { BUFFALO_TIME_ZONE } from "@/time/buffaloDate";

const ONLINE_VENUE = /\b(?:online|zoom|virtual|webinar|livestream)\b/iu;
/** A street line such as "1 Seneca Street"; matches job location parsing. */
const STREET_LINE = /^\d+[A-Za-z]?\s+\S/u;
const REGION_LINE = /^NY(?:\s+(\d{5}))?$/iu;
/** "Buffalo NY 14214" written as one part. */
const CITY_REGION_LINE = /^([A-Za-z][A-Za-z .'-]*?)\s+NY(?:\s+(\d{5}))?$/iu;
/** A ZIP written alone: "Buffalo Iron Works, 49 Illinois Street, 14203". */
const ZIP_LINE = /^(\d{5})(?:-\d{4})?$/u;
/** A city name after the street; rejects "Suite 5" and "2nd Floor". */
const CITY_LINE = /^(?!(?:suite|room|floor|unit)\b)[A-Za-z][A-Za-z .'-]*$/iu;
/**
 * Listings have no access field, so restriction is read from the host's own
 * words in the venue, type, audience, or name: "invite-only", "Private",
 * "member networking event", "accepted founders". "Community members" alone
 * describes who comes, not who may.
 */
const RESTRICTED_ACCESS =
  /\b(?:invite[- ]only|invitation[- ]only|by invitation|members?[- ]only|member networking|private|closed to the public|accepted (?:founders|teams|participants|startups))\b/iu;
/** A place the host keeps undisclosed is not a location a searcher can use. */
const UNDISCLOSED_VENUE =
  /shared with registered participants|\bTB[AD]\b|^Venue on (?:Meetup|Luma)$/iu;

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

/**
 * Reads the published venue text into a PostalAddress. Only Western New York
 * events are published, so the region and country are always known. The
 * street, city, and ZIP come from the host's own words, then from the known
 * venue the text names (an address copied from the venue's official page),
 * then the city from the ZIP. Nothing is guessed.
 */
export function venueAddress(venue: string, host?: string) {
  let streetAddress: string | undefined;
  let addressLocality: string | undefined;
  let postalCode: string | undefined;
  const parts = venue.split(",").map((value) => value.trim());
  for (const [index, part] of parts.entries()) {
    const region = REGION_LINE.exec(part);
    const cityRegion = region ? null : CITY_REGION_LINE.exec(part);
    const zip = ZIP_LINE.exec(part);
    if (region) {
      postalCode = region[1] ?? postalCode;
      // "…, Buffalo, NY 14203": the city sits just before the state.
      const before = parts[index - 1];
      if (!addressLocality && before && CITY_LINE.test(before)) {
        addressLocality = before;
      }
    } else if (cityRegion && index > 0) {
      addressLocality ??= cityRegion[1];
      postalCode = cityRegion[2] ?? postalCode;
    } else if (zip) {
      postalCode ??= zip[1];
    } else if (!streetAddress && STREET_LINE.test(part)) {
      const inBuffalo = /\s+Buffalo$/iu.exec(part);
      streetAddress = inBuffalo ? part.slice(0, inBuffalo.index) : part;
      addressLocality = inBuffalo ? "Buffalo" : undefined;
    } else if (streetAddress && !addressLocality && CITY_LINE.test(part)) {
      addressLocality = part;
    }
  }
  const known = streetAddress ? null : findKnownVenue(venue, host);
  if (known) {
    streetAddress = known.streetAddress;
    addressLocality ??= known.addressLocality;
    postalCode ??= known.postalCode;
  }
  addressLocality ??= cityForZip(postalCode) ?? undefined;
  return {
    "@type": "PostalAddress",
    streetAddress,
    addressLocality,
    addressRegion: "NY",
    postalCode,
    addressCountry: "US",
  };
}

/** True when the address names a street and a town: enough to find it. */
export function isFullAddress(address: ReturnType<typeof venueAddress>) {
  return Boolean(address.streetAddress && address.addressLocality);
}

/** "160 Delaware Rd., Kenmore, NY 14217", or null without a street. */
export function addressLine(
  address: ReturnType<typeof venueAddress>,
): string | null {
  if (!address.streetAddress) {
    return null;
  }
  const region = address.postalCode ? `NY ${address.postalCode}` : "NY";
  return [address.streetAddress, address.addressLocality, region]
    .filter(Boolean)
    .join(", ");
}

/**
 * The venue a page can show: "Online" for online-only listings (including a
 * venue-less listing whose own name says it's virtual), the published venue
 * otherwise, or null when the source gives no place at all.
 */
export function eventVenueLabel(venue: string, name: string): string | null {
  const trimmed = venue.trim();
  if (!trimmed) {
    return ONLINE_VENUE.test(name) ? "Online" : null;
  }
  const parts = trimmed.split(/\s+and\s+/iu);
  return parts.every((part) => ONLINE_VENUE.test(part)) ? "Online" : trimmed;
}

/** Splits "Online and Tri-Main, 2495 Main Street" into its online and in-person parts. */
function eventLocation(
  venue: string,
  registrationUrl: string,
  host: string | undefined,
) {
  const parts = venue.split(/\s+and\s+/iu).map((part) => part.trim());
  const inPerson = parts.filter((part) => part && !ONLINE_VENUE.test(part));
  const online = parts.some((part) => ONLINE_VENUE.test(part));
  const virtual = { "@type": "VirtualLocation", url: registrationUrl };
  const placeName = inPerson.join(" and ");
  const place = {
    "@type": "Place",
    name: placeName,
    address: venueAddress(placeName, host),
  };
  if (online && inPerson.length > 0) {
    return {
      eventAttendanceMode: "https://schema.org/MixedEventAttendanceMode",
      location: [virtual, place],
    };
  }
  if (online) {
    return {
      eventAttendanceMode: "https://schema.org/OnlineEventAttendanceMode",
      location: virtual,
    };
  }
  return {
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: place,
  };
}

/** True when the listing's own words limit who may attend. */
export function isRestrictedEvent(
  input: Pick<EventStructuredDataInput, "name" | "venue" | "type" | "audience">,
): boolean {
  return [input.name, input.venue, input.type, input.audience].some((text) =>
    RESTRICTED_ACCESS.test(text),
  );
}

/** True when the venue names a physical place someone can go to. */
function hasPhysicalVenue(venue: string): boolean {
  return venue
    .split(/\s+and\s+/iu)
    .map((part) => part.trim())
    .some(
      (part) =>
        part && !ONLINE_VENUE.test(part) && !UNDISCLOSED_VENUE.test(part),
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
