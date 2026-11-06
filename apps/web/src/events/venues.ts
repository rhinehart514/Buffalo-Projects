import type { EventAuditError } from "./accuracy";
import type { CuratedCheckFlag } from "./refreshReport";
import type { PageEventFacts } from "./sourceFacts";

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

/**
 * A place events name without its address. Every address is copied from the
 * page cited in `source`, never inferred; a venue nobody published an address
 * for stays out of the table.
 */
export interface KnownVenue {
  /** The venue as sources write it; aliases cover other spellings. */
  readonly name: string;
  readonly aliases?: readonly string[];
  /** A short name for titles: "Kenmore Library". */
  readonly shortName: string;
  /**
   * A generic name ("Ice Arena") matches only for these hosts, compared
   * case-insensitively against the listing's host.
   */
  readonly hosts?: readonly string[];
  readonly streetAddress: string;
  readonly addressLocality: string;
  readonly postalCode: string;
  /** The official page the address was read from (2026-10-30). */
  readonly source: string;
}

const LIBRARY_PAGE = "https://www.buffalolib.org/locations-hours/";

/**
 * Buffalo & Erie County Public Library locations, the top venues by event
 * count, then the other recurring venues whose listings omit the address.
 */
export const KNOWN_VENUES: readonly KnownVenue[] = [
  {
    name: "Central Library",
    shortName: "Central Library",
    streetAddress: "1 Lafayette Square",
    addressLocality: "Buffalo",
    postalCode: "14203",
    source: `${LIBRARY_PAGE}central-downtown-buffalo`,
  },
  {
    name: "Kenmore Branch",
    aliases: ["Kenmore Branch Library"],
    shortName: "Kenmore Library",
    streetAddress: "160 Delaware Rd.",
    addressLocality: "Kenmore",
    postalCode: "14217",
    source: `${LIBRARY_PAGE}kenmore-branch`,
  },
  {
    name: "Lackawanna Public Library",
    shortName: "Lackawanna Library",
    streetAddress: "560 Ridge Rd.",
    addressLocality: "Lackawanna",
    postalCode: "14218",
    source: `${LIBRARY_PAGE}lackawanna-public-library`,
  },
  {
    name: "Frank E. Merriweather, Jr. Branch",
    aliases: ["Frank E. Merriweather, Jr. Library"],
    shortName: "Merriweather Library",
    streetAddress: "1324 Jefferson Avenue",
    addressLocality: "Buffalo",
    postalCode: "14208",
    source: `${LIBRARY_PAGE}frank-e-merriweather-jr-branch`,
  },
  {
    name: "West Seneca Public Library",
    shortName: "West Seneca Library",
    streetAddress: "1300 Union Rd.",
    addressLocality: "West Seneca",
    postalCode: "14224",
    source: `${LIBRARY_PAGE}west-seneca-public-library`,
  },
  {
    name: "Lancaster Public Library",
    shortName: "Lancaster Library",
    streetAddress: "5466 Broadway",
    addressLocality: "Lancaster",
    postalCode: "14086",
    source: `${LIBRARY_PAGE}lancaster-public-library`,
  },
  {
    name: "Crane Branch",
    aliases: ["Crane Branch Library"],
    shortName: "Crane Library",
    streetAddress: "633 Elmwood Ave.",
    addressLocality: "Buffalo",
    postalCode: "14222",
    source: `${LIBRARY_PAGE}crane-branch`,
  },
  {
    name: "Orchard Park Public Library",
    shortName: "Orchard Park Library",
    streetAddress: "S-4570 South Buffalo St.",
    addressLocality: "Orchard Park",
    postalCode: "14127",
    source: `${LIBRARY_PAGE}orchard-park-public-library`,
  },
  {
    name: "Dudley Branch",
    aliases: ["Dudley Branch Library"],
    shortName: "Dudley Library",
    streetAddress: "2010 South Park Ave.",
    addressLocality: "Buffalo",
    postalCode: "14220",
    source: `${LIBRARY_PAGE}dudley-branch`,
  },
  {
    name: "Concord Public Library",
    shortName: "Concord Library",
    streetAddress: "18 Chapel St.",
    addressLocality: "Springville",
    postalCode: "14141",
    source: `${LIBRARY_PAGE}concord-public-library`,
  },
  {
    name: "Isaías González-Soto Branch Library",
    aliases: ["Isaías González-Soto Branch"],
    shortName: "González-Soto Library",
    streetAddress: "280 Porter Ave",
    addressLocality: "Buffalo",
    postalCode: "14201",
    source: `${LIBRARY_PAGE}isaias-gonzalez-soto-branch-library`,
  },
  {
    name: "Newstead Public Library",
    shortName: "Newstead Library",
    streetAddress: "33 Main St.",
    addressLocality: "Akron",
    postalCode: "14001",
    source: `${LIBRARY_PAGE}newstead-public-library`,
  },
  {
    name: "Town of Collins Public Library",
    aliases: ["Collins Public Library"],
    shortName: "Collins Library",
    streetAddress: "2341 Main St.",
    addressLocality: "Collins",
    postalCode: "14034",
    source: `${LIBRARY_PAGE}town-collins-public-library`,
  },
  {
    name: "Hamburg Public Library",
    shortName: "Hamburg Library",
    streetAddress: "102 Buffalo St.",
    addressLocality: "Hamburg",
    postalCode: "14075",
    source: `${LIBRARY_PAGE}hamburg-public-library`,
  },
  {
    name: "Clarence Public Library",
    shortName: "Clarence Library",
    streetAddress: "Three Town Place",
    addressLocality: "Clarence",
    postalCode: "14031",
    source: `${LIBRARY_PAGE}clarence-public-library`,
  },
  {
    name: "Elma Public Library",
    shortName: "Elma Library",
    streetAddress: "1860 Bowen Rd.",
    addressLocality: "Elma",
    postalCode: "14059",
    source: `${LIBRARY_PAGE}elma-public-library`,
  },
  {
    name: "Clearfield Branch Library",
    aliases: ["Clearfield Branch"],
    shortName: "Clearfield Library",
    streetAddress: "770 Hopkins Rd.",
    addressLocality: "Williamsville",
    postalCode: "14221",
    source: `${LIBRARY_PAGE}clearfield-branch-library`,
  },
  {
    name: "North Collins Public Library",
    shortName: "North Collins Library",
    streetAddress: "2095 School St.",
    addressLocality: "North Collins",
    postalCode: "14111",
    source: `${LIBRARY_PAGE}north-collins-public-library`,
  },
  {
    name: "Angola Public Library",
    shortName: "Angola Library",
    streetAddress: "34 N. Main St.",
    addressLocality: "Angola",
    postalCode: "14006",
    source: `${LIBRARY_PAGE}angola-public-library`,
  },
  {
    name: "Boston Free Library",
    shortName: "Boston Free Library",
    streetAddress: "9475 Boston State Rd.",
    addressLocality: "Boston",
    postalCode: "14025",
    source: `${LIBRARY_PAGE}boston-free-library`,
  },
  {
    name: "North Park Branch",
    aliases: ["North Park Branch Library"],
    shortName: "North Park Library",
    streetAddress: "975 Hertel Ave",
    addressLocality: "Buffalo",
    postalCode: "14216",
    source: `${LIBRARY_PAGE}north-park-branch`,
  },
  {
    name: "Eggertsville-Snyder Branch",
    aliases: ["Eggertsville-Snyder Branch Library"],
    shortName: "Eggertsville-Snyder Library",
    streetAddress: "4622 Main St.",
    addressLocality: "Snyder",
    postalCode: "14226",
    source: `${LIBRARY_PAGE}eggertsville-snyder-branch`,
  },
  {
    name: "Audubon - Honorable Shirley Chisholm Library",
    aliases: ["Hon. Shirley Chisholm Library", "Audubon Library"],
    shortName: "Shirley Chisholm Library",
    streetAddress: "350 John James Audubon Parkway",
    addressLocality: "Amherst",
    postalCode: "14228",
    source: `${LIBRARY_PAGE}Hon.-Shirley-Chisholm-Library-(formerly-Audubon)`,
  },
  {
    name: "Grand Island Memorial Library",
    shortName: "Grand Island Library",
    streetAddress: "1715 Bedell Rd.",
    addressLocality: "Grand Island",
    postalCode: "14072",
    source: `${LIBRARY_PAGE}grand-island-memorial-library`,
  },
  {
    name: "Lake Shore Public Library",
    aliases: ["Lake Shore Branch Library"],
    shortName: "Lake Shore Library",
    streetAddress: "S-4857 Lake Shore Rd.",
    addressLocality: "Hamburg",
    postalCode: "14075",
    source: `${LIBRARY_PAGE}lake-shore-branch-library`,
  },
  {
    name: "Eden Library",
    shortName: "Eden Library",
    streetAddress: "2901 E. Church St.",
    addressLocality: "Eden",
    postalCode: "14057",
    source: `${LIBRARY_PAGE}eden-library`,
  },
  {
    name: "Julia Boyer Reinstein Library",
    aliases: ["Julia Boyer Reinstein"],
    shortName: "Julia Boyer Reinstein Library",
    streetAddress: "1030 Losson Rd.",
    addressLocality: "Cheektowaga",
    postalCode: "14227",
    source: `${LIBRARY_PAGE}julia-boyer-reinstein-library`,
  },
  {
    name: "Aurora Town Public Library",
    shortName: "Aurora Town Library",
    streetAddress: "550 Main St.",
    addressLocality: "East Aurora",
    postalCode: "14052",
    source: `${LIBRARY_PAGE}aurora-town-public-library`,
  },
  {
    name: "Anna Reinstein Memorial Library",
    shortName: "Anna Reinstein Library",
    streetAddress: "2580 Harlem Rd.",
    addressLocality: "Cheektowaga",
    postalCode: "14225",
    source: `${LIBRARY_PAGE}anna-reinstein-memorial-library`,
  },
  {
    name: "Elaine M. Panty Branch",
    aliases: ["Elaine M. Panty Branch Library"],
    shortName: "Elaine M. Panty Library",
    streetAddress: "820 Tonawanda St.",
    addressLocality: "Buffalo",
    postalCode: "14207",
    source: `${LIBRARY_PAGE}elaine-m-panty-branch`,
  },
  {
    name: "Williamsville Branch",
    aliases: ["Williamsville Branch Library"],
    shortName: "Williamsville Library",
    streetAddress: "5571 Main St.",
    addressLocality: "Williamsville",
    postalCode: "14221",
    source: `${LIBRARY_PAGE}williamsville-branch`,
  },
  {
    name: "Alden Ewell Free Library",
    shortName: "Alden Ewell Library",
    streetAddress: "13280 Broadway",
    addressLocality: "Alden",
    postalCode: "14004",
    source: `${LIBRARY_PAGE}alden-ewell-free-library`,
  },
  {
    name: "Kenilworth Branch",
    aliases: ["Kenilworth Branch Library"],
    shortName: "Kenilworth Library",
    streetAddress: "318 Montrose Avenue",
    addressLocality: "Buffalo",
    postalCode: "14223",
    source: `${LIBRARY_PAGE}kenilworth-branch`,
  },
  {
    name: "City of Tonawanda Public Library",
    aliases: ["Tonawanda Public Library (City of)"],
    shortName: "Tonawanda Library",
    streetAddress: "333 Main St.",
    addressLocality: "Tonawanda",
    postalCode: "14150",
    source: `${LIBRARY_PAGE}city-tonawanda-public-library`,
  },
  {
    name: "Leroy R. Coles, Jr. Branch",
    aliases: ["Leroy R. Coles, Jr. Branch Library"],
    shortName: "Leroy R. Coles Library",
    streetAddress: "1187 E. Delavan Ave.",
    addressLocality: "Buffalo",
    postalCode: "14215",
    source: `${LIBRARY_PAGE}leroy-r-coles-jr-branch-library`,
  },
  {
    name: "East Clinton Branch",
    aliases: ["East Clinton Branch Library"],
    shortName: "East Clinton Library",
    streetAddress: "1929 Clinton St.",
    addressLocality: "Buffalo",
    postalCode: "14206",
    source: `${LIBRARY_PAGE}east-clinton-branch`,
  },
  {
    name: "Marilla Free Library",
    shortName: "Marilla Library",
    streetAddress: "11637 Bullis Rd.",
    addressLocality: "Marilla",
    postalCode: "14102",
    source: `${LIBRARY_PAGE}marilla-free-library`,
  },
  {
    name: "Shea's Buffalo",
    aliases: ["Shea's Buffalo Theatre", "Shea's Performing Arts Center"],
    shortName: "Shea's Buffalo",
    streetAddress: "646 Main Street",
    addressLocality: "Buffalo",
    postalCode: "14202",
    source: "https://www.sheas.org/buffalo-theatre/",
  },
  {
    name: "Shea's Smith",
    aliases: ["Shea's Smith Theatre"],
    shortName: "Shea's Smith",
    streetAddress: "654 Main Street",
    addressLocality: "Buffalo",
    postalCode: "14202",
    source: "https://www.sheas.org/smith-theatre/",
  },
  {
    name: "Shea's 710",
    aliases: ["Shea's 710 Theatre"],
    shortName: "Shea's 710",
    streetAddress: "710 Main Street",
    addressLocality: "Buffalo",
    postalCode: "14202",
    source: "https://www.sheas.org/710-theatre/",
  },
  {
    // The athletics page gives this as the arena's GPS address; the campus
    // mailing address is 1300 Elmwood Avenue.
    name: "Ice Arena",
    hosts: ["Buffalo State University", "Buffalo State"],
    shortName: "Buffalo State Ice Arena",
    streetAddress: "801 Grant St.",
    addressLocality: "Buffalo",
    postalCode: "14222",
    source: "https://buffalostateathletics.com/facilities/ice-arena/3",
  },
  {
    name: "Rockwell Hall",
    hosts: ["Buffalo State University", "Buffalo State"],
    shortName: "Rockwell Hall",
    streetAddress: "1300 Elmwood Avenue",
    addressLocality: "Buffalo",
    postalCode: "14222",
    source: "https://www.buffalostatepac.org/",
  },
  {
    name: "Center for the Arts",
    aliases: ["UB Center for the Arts"],
    hosts: ["University at Buffalo"],
    shortName: "UB Center for the Arts",
    streetAddress: "100 Coventry Loop",
    addressLocality: "Buffalo",
    postalCode: "14260",
    source: "https://www.buffalo.edu/art-galleries/visit.html",
  },
  {
    name: "Buffalo Zoo",
    shortName: "Buffalo Zoo",
    streetAddress: "300 Parkside Ave.",
    addressLocality: "Buffalo",
    postalCode: "14214",
    source: "https://buffalozoo.org/",
  },
];

/** Lowercase, accents and curly quotes folded, spacing collapsed. */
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
 * Western New York ZIP codes and the town each official address above pairs
 * them with. A ZIP two sources disagree on is left out rather than guessed.
 */
export const ZIP_CITIES: ReadonlyMap<string, string> = (() => {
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
export function cityForZip(zip: string | undefined): string | null {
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

/**
 * The venue line the facts support: "Online", the place, or "Online and" the
 * place for a hybrid event. Null when the page states no location.
 */
export function pageFactsVenue(facts: PageEventFacts): string | null {
  if (facts.attendance === "online" || facts.status === "moved-online") {
    return "Online";
  }
  if (facts.attendance === "mixed") {
    return facts.place ? `Online and ${facts.place}` : "Online";
  }
  return facts.place;
}

const ONLINE = /\b(?:online|virtual|zoom|webinar|livestream)\b/i;
const STOPWORDS = new Set([
  "buffalo",
  "ny",
  "new",
  "york",
  "the",
  "at",
  "and",
  "of",
  "usa",
  "suite",
  "floor",
]);

function venueWords(
  text: string,
  policy: "audit" | "curated" = "audit",
): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(
        (word) =>
          word.length > 1 &&
          !STOPWORDS.has(word) &&
          (policy === "audit" || (word !== "us" && word !== "room")),
      ),
  );
}

/**
 * A room with no building ("Community Room", "Meeting Room B", "Auditorium"):
 * LibCal states only the room in its JSON-LD, so it cannot contradict a
 * branch name.
 */
const ROOM_ONLY =
  /^(?:the\s+)?(?:[a-z]+\s+)?(?:room|auditorium|lobby|classroom|lounge)(?:\s+[a-z0-9]{1,3})?$/i;

export function venueErrors(
  ours: string,
  facts: PageEventFacts,
): EventAuditError[] {
  const stated = pageFactsVenue(facts);
  if (!stated) {
    return [];
  }
  const oursTrimmed = ours.trim();
  const statedPlace = facts.attendance === "online" ? null : facts.place;
  if (!oursTrimmed) {
    return [
      {
        type: "wrong-venue",
        severity: statedPlace ? "material" : "minor",
        ours: "(blank)",
        source: stated,
      },
    ];
  }
  if (isVenuePlaceholder(oursTrimmed)) {
    return [
      {
        type: "wrong-venue",
        severity: "minor",
        ours: oursTrimmed,
        source: stated,
      },
    ];
  }
  const oursOnline = ONLINE.test(oursTrimmed);
  const oursPlace = oursTrimmed
    .split(/\s+and\s+/i)
    .filter((part) => !ONLINE.test(part))
    .join(" ");
  if (statedPlace && !oursPlace && oursOnline) {
    return [
      {
        type: "wrong-venue",
        severity: "material",
        ours: oursTrimmed,
        source: stated,
      },
    ];
  }
  if (
    !statedPlace &&
    facts.attendance === "online" &&
    oursPlace &&
    !oursOnline
  ) {
    return [
      {
        type: "wrong-venue",
        severity: "material",
        ours: oursTrimmed,
        source: stated,
      },
    ];
  }
  if (statedPlace && oursPlace && !ROOM_ONLY.test(statedPlace.trim())) {
    const theirs = venueWords(statedPlace);
    // "Buffalo, NY (address shared with registered participants)" states the
    // same city as a source that hides the street: both reduce to no words.
    const ourWords = [
      ...venueWords(oursPlace.replace(REGISTERED_ONLY_SUFFIX, "")),
    ];
    const sameCityOnly = theirs.size === 0 && ourWords.length === 0;
    if (!sameCityOnly && !ourWords.some((word) => theirs.has(word))) {
      return [
        {
          type: "wrong-venue",
          severity: "material",
          ours: oursTrimmed,
          source: stated,
        },
      ];
    }
  }
  return [];
}

export function venueFlag(
  ours: string,
  stated: string | null,
): CuratedCheckFlag | null {
  if (!stated || isVenueUnknown(ours)) {
    return null;
  }
  const oursOnline = ONLINE.test(ours);
  const statedOnline = ONLINE.test(stated);
  const oursPlace = ours
    .split(/\s+and\s+/i)
    .filter((part) => !ONLINE.test(part))
    .join(" ");
  const statedPlace = stated
    .split(/\s+and\s+/i)
    .filter((part) => !ONLINE.test(part))
    .join(" ");
  if (statedOnline && !statedPlace && oursPlace && !oursOnline) {
    return {
      kind: "venue-mismatch",
      detail: `listed at "${ours}"; the source says it is online`,
    };
  }
  if (statedPlace && !oursPlace && oursOnline) {
    return {
      kind: "venue-mismatch",
      detail: `listed as online; the source gives "${stated}"`,
    };
  }
  if (statedPlace && oursPlace) {
    const theirs = venueWords(statedPlace, "curated");
    const shared = [...venueWords(oursPlace, "curated")].some((word) =>
      theirs.has(word),
    );
    if (!shared) {
      return {
        kind: "venue-mismatch",
        detail: `listed at "${ours}"; the source gives "${stated}"`,
      };
    }
  }
  return null;
}

export function isOnlineVenue(value: string): boolean {
  return ONLINE.test(value);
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
