import { KNOWN_VENUES, type KnownVenue } from "./knownVenues";

import {
  placeIdentity,
  type PlaceIdentity,
  type PublicIdentityRegistry,
} from "@/publicData/identity";
/**
 * Venue wording shared by every reader. A placeholder says where the venue is
 * stated instead of leaving the field blank or guessing a place.
 */

/** Meetup's calendar export never carries LOCATION; the event page does. */
export const VENUE_ON_MEETUP = "Venue on Meetup";
/** Luma lists the event in person but its calendar entry gives only a link. */
export const VENUE_ON_LUMA = "Venue on Luma";
/** Luma hides the street until a guest registers ("Register to See Address"). */
export const REGISTERED_ONLY_SUFFIX =
  "(address shared with registered participants)";

const PLACEHOLDER = /^Venue on (?:Meetup|Luma)$/i;

/** True for a placeholder: the source states a venue we have not read. */
export function isVenuePlaceholder(venue: string): boolean {
  return PLACEHOLDER.test(venue.trim());
}

/** Blank or a placeholder: nothing about the place itself is known. */
export function isVenueUnknown(venue: string): boolean {
  return venue.trim() === "" || isVenuePlaceholder(venue);
}

const COUNTRY = /^(?:usa?|united states(?: of america)?)$/i;
const STATE = /^(?:NY|New York)(?:\s+\d{5})?$/i;

/**
 * Joins venue parts into one comma-separated line without the repeats that
 * platforms add: Meetup's streetAddress repeats the city and state, and some
 * regions arrive truncated ("Ne"). Country names are dropped; every event is
 * in the United States.
 */
export function cleanVenueText(
  parts: readonly (string | null | undefined)[],
): string {
  const kept: string[] = [];
  const pieces = parts
    .flatMap((part) => (part ?? "").split(/,|\n/))
    .map((part) => part.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  for (const piece of pieces) {
    const lower = piece.toLowerCase();
    if (COUNTRY.test(piece)) {
      continue;
    }
    // "NY, 14213" from a calendar export reads as "NY 14213".
    const last = kept[kept.length - 1];
    if (/^\d{5}$/.test(piece) && last && /^(?:NY|New York)$/i.test(last)) {
      kept[kept.length - 1] = `${last} ${piece}`;
      continue;
    }
    const repeated = kept.some((earlier) => {
      const known = earlier.toLowerCase();
      return known === lower || known.startsWith(`${lower} `);
    });
    if (repeated) {
      continue;
    }
    // "Ne" after "NY 14260": a truncated region repeat.
    if (
      kept.some((earlier) => STATE.test(earlier)) &&
      lower.length <= 8 &&
      "new york".startsWith(lower)
    ) {
      continue;
    }
    kept.push(piece);
  }
  return kept.join(", ");
}

const STREET_SUFFIXES = new Map(
  Object.entries({
    street: "st",
    st: "st",
    avenue: "ave",
    ave: "ave",
    av: "ave",
    road: "rd",
    rd: "rd",
    boulevard: "blvd",
    blvd: "blvd",
    drive: "dr",
    dr: "dr",
    place: "pl",
    pl: "pl",
    parkway: "pkwy",
    pkwy: "pkwy",
    lane: "ln",
    ln: "ln",
    court: "ct",
    ct: "ct",
    highway: "hwy",
    hwy: "hwy",
    square: "sq",
    sq: "sq",
    way: "way",
    terrace: "ter",
    ter: "ter",
  }),
);

const DIRECTIONS = new Map(
  Object.entries({
    east: "e",
    e: "e",
    west: "w",
    w: "w",
    north: "n",
    n: "n",
    south: "s",
    s: "s",
  }),
);

/**
 * The street line of a venue as a comparable key: "334 East Utica Street"
 * and "334 E Utica St" both become "334 e utica st". Null when the venue
 * names no numbered street.
 */
export function streetKey(venue: string): string | null {
  const match =
    /\b(\d{1,6}[a-z]?)\s+((?:[a-z][a-z.']*\s+){0,4}?)(street|st|avenue|ave|av|road|rd|boulevard|blvd|drive|dr|place|pl|parkway|pkwy|lane|ln|court|ct|highway|hwy|square|sq|way|terrace|ter)\b\.?/i.exec(
      venue,
    );
  if (!match) {
    return null;
  }
  const [, number = "", middle = "", suffix = ""] = match;
  const words = middle
    .toLowerCase()
    .replace(/[.']/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => DIRECTIONS.get(word) ?? word);
  if (words.length === 0) {
    return null;
  }
  return [
    number.toLowerCase(),
    ...words,
    STREET_SUFFIXES.get(suffix.toLowerCase()) ?? suffix.toLowerCase(),
  ].join(" ");
}

function venueKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[‘’]/gu, "'")
    .replace(/\s+/gu, " ")
    .trim()
    .toLowerCase();
}

const VENUES_BY_KEY = new Map<string, KnownVenue>(
  KNOWN_VENUES.flatMap((venue) =>
    [venue.name, ...(venue.aliases ?? [])].map(
      (name) => [venueKey(name), venue] as const,
    ),
  ),
);

function hostAllowed(venue: KnownVenue, host: string | undefined): boolean {
  if (!venue.hosts) {
    return true;
  }
  const key = host ? venueKey(host) : "";
  return venue.hosts.some((allowed) => venueKey(allowed) === key);
}

/**
 * The known venue a listing names: the whole venue text first ("Frank E.
 * Merriweather, Jr. Branch"), then each part split at commas, " / " and
 * " - " ("West Room, Central Library", "Shea's Buffalo, Buffalo, NY",
 * "Center for the Arts - Drama Theatre"). Null when no part is a known venue.
 */
export function findKnownVenue(
  venue: string,
  host?: string,
): KnownVenue | null {
  const candidates = [venue, ...venue.split(/,|\s[/-]\s/u)];
  for (const candidate of candidates) {
    const found = VENUES_BY_KEY.get(venueKey(candidate));
    if (found && hostAllowed(found, host)) {
      return found;
    }
  }
  return null;
}

/**
 * Western New York ZIP codes and the town each known venue's address pairs
 * them with. A ZIP two sources disagree on is left out rather than guessed.
 */
const ZIP_CITIES: ReadonlyMap<string, string> = (() => {
  const towns = new Map<string, Set<string>>();
  for (const venue of KNOWN_VENUES) {
    const set = towns.get(venue.postalCode) ?? new Set<string>();
    set.add(venue.addressLocality);
    towns.set(venue.postalCode, set);
  }
  return new Map(
    [...towns]
      .filter(([, set]) => set.size === 1)
      .map(([zip, set]) => [zip, [...set][0]!] as const),
  );
})();

/** The town for a WNY ZIP code, or null when no cited address states it. */
function cityForZip(zip: string | undefined): string | null {
  return zip ? (ZIP_CITIES.get(zip) ?? null) : null;
}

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
/** A place the host keeps undisclosed is not a location a searcher can use. */
const UNDISCLOSED_VENUE =
  /shared with registered participants|\bTB[AD]\b|^Venue on (?:Meetup|Luma)$/iu;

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
export function eventLocation(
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

/** True when the venue names a physical place someone can go to. */
export function hasPhysicalVenue(venue: string): boolean {
  return venue
    .split(/\s+and\s+/iu)
    .map((part) => part.trim())
    .some(
      (part) =>
        part && !ONLINE_VENUE.test(part) && !UNDISCLOSED_VENUE.test(part),
    );
}

export function eventPlace(
  venue: string,
  sourceId: string,
  registry: PublicIdentityRegistry,
): PlaceIdentity | null {
  const label = venue.trim();
  if (
    !label ||
    /\b(?:online|virtual|zoom)\b/i.test(label) ||
    /shared with registered participants/i.test(label) ||
    isVenuePlaceholder(label)
  ) {
    return null;
  }
  return placeIdentity(label, { sourceId }, registry);
}

/** Meetup omits LOCATION entirely, so an empty location is unknown, not online. */
export function isOnline(location: string): boolean {
  return (
    /^https?:\/\//i.test(location) ||
    /\b(?:online|virtual|zoom)\b/i.test(location)
  );
}

export function isOnlineVenue(value: string): boolean {
  return ONLINE_VENUE.test(value);
}

/** A location the platform itself stated, read from outside the ICS file. */
export interface StatedLocation {
  online: boolean;
  /** "Online", a place, or a placeholder naming where the venue is stated. */
  venue: string;
}

/** Western New York, generously: Erie, Niagara, and the surrounding counties. */
export function isWnyCoordinate(latitude: number, longitude: number): boolean {
  return (
    latitude >= 41.95 &&
    latitude <= 43.45 &&
    longitude >= -79.8 &&
    longitude <= -77.6
  );
}
