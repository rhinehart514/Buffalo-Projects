import { WNY_PORTFOLIO_BOARD_PREFIX } from "./sourceRegistry";
import { findWnyMunicipality } from "./wnyMunicipalities";

/** Towns and cities that locate a posting in Western New York. */
export const WNY_PLACES = [
  "Akron",
  "Alden",
  "Amherst",
  "Angola",
  "Batavia",
  "Blasdell",
  "Buffalo",
  "Cheektowaga",
  "Clarence",
  "Depew",
  "Dunkirk",
  "East Aurora",
  "Fredonia",
  "Getzville",
  "Grand Island",
  "Hamburg",
  "Kenmore",
  "Lackawanna",
  "Lancaster",
  "Lewiston",
  "Lockport",
  "Niagara Falls",
  "North Tonawanda",
  "Olean",
  "Orchard Park",
  "Sanborn",
  "Springville",
  "Tonawanda",
  "West Seneca",
  "Williamsville",
] as const;

/**
 * True for a name that places a posting in WNY even without a state, as
 * free-text admission already treats it. Other WNY municipalities share names
 * with better-known places elsewhere (Medina, Portland, Charlotte), so they
 * need the posting to say New York.
 */
export function isStandaloneWnyPlace(name: string): boolean {
  const lower = name.trim().toLowerCase();
  return WNY_PLACES.some((place) => place.toLowerCase() === lower);
}

const WNY_PLACE_PATTERN = new RegExp(
  `\\b(?:${[...WNY_PLACES, "erie county", "niagara county", "western new york", "wny"].join("|")})\\b`,
  "i",
);

const TRAILING_WNY_PLACE = new RegExp(
  `(?:^|[\\s\\-–—:])(${[...WNY_PLACES]
    // Longest first, so "North Tonawanda" wins over "Tonawanda".
    .sort((a, b) => b.length - a.length)
    .join("|")})$`,
  "i",
);

const US_STATES = {
  alabama: "AL",
  alaska: "AK",
  arizona: "AZ",
  arkansas: "AR",
  california: "CA",
  colorado: "CO",
  connecticut: "CT",
  delaware: "DE",
  "district of columbia": "DC",
  florida: "FL",
  georgia: "GA",
  hawaii: "HI",
  idaho: "ID",
  illinois: "IL",
  indiana: "IN",
  iowa: "IA",
  kansas: "KS",
  kentucky: "KY",
  louisiana: "LA",
  maine: "ME",
  maryland: "MD",
  massachusetts: "MA",
  michigan: "MI",
  minnesota: "MN",
  mississippi: "MS",
  missouri: "MO",
  montana: "MT",
  nebraska: "NE",
  nevada: "NV",
  "new hampshire": "NH",
  "new jersey": "NJ",
  "new mexico": "NM",
  "new york": "NY",
  "north carolina": "NC",
  "north dakota": "ND",
  ohio: "OH",
  oklahoma: "OK",
  oregon: "OR",
  pennsylvania: "PA",
  "rhode island": "RI",
  "south carolina": "SC",
  "south dakota": "SD",
  tennessee: "TN",
  texas: "TX",
  utah: "UT",
  vermont: "VT",
  virginia: "VA",
  washington: "WA",
  "west virginia": "WV",
  wisconsin: "WI",
  wyoming: "WY",
} as const;

const US_STATE_CODES = new Map<string, string>(Object.entries(US_STATES));

const US_STATE_CODE_SET = new Set<string>(Object.values(US_STATES));

/** A two-letter code or full name of a US state, as its code. */
export function usStateCode(text: string): string | null {
  const trimmed = text.trim();
  if (US_STATE_CODE_SET.has(trimmed)) {
    return trimmed;
  }
  return US_STATE_CODES.get(trimmed.toLowerCase()) ?? null;
}

/** The WNY town a name such as "North Campus - Williamsville" ends with. */
export function trailingWnyPlace(text: string): string | null {
  const match = TRAILING_WNY_PLACE.exec(text.trim())?.[1];
  return match
    ? (WNY_PLACES.find(
        (place) => place.toLowerCase() === match.toLowerCase(),
      ) ?? null)
    : null;
}

/** Give "Jamestown NY 14701" the same boundaries as "Jamestown, NY 14701". */
export function separateStateCode(location: string): string {
  return location.replace(
    /([a-zA-Z.])\s+([A-Z]{2})(?=\s*(?:\d{5}(?:-\d{4})?)?\s*(?:,|$))/gu,
    (match, last: string, code: string) =>
      usStateCode(code) ? last + ", " + code : match,
  );
}

/** States named after a comma, as in "Akron, OH" or "Buffalo, New York". */
function statesNamed(location: string): string[] {
  return location
    .split(",")
    .slice(1)
    .map((segment) =>
      usStateCode(segment.replace(/\([^)]*\)|\b\d{5}(?:-\d{4})?\b/gu, "")),
    )
    .filter((code): code is string => code !== null);
}

/** True when every listed place names a US state other than New York. */
export function isOutsideNewYork(text: string): boolean {
  return text.split(";").every((location) => {
    const states = statesNamed(separateStateCode(location));
    return states.length > 0 && !states.includes("NY");
  });
}

// Workday summarizes multi-location postings as "3 Locations"; only the
// detail page can say whether one of them is in WNY.
const UNRESOLVED_LOCATION_PATTERN = /^\s*\d+\s+locations?\s*$/i;

/**
 * True when free-text location names a Western New York place. Several WNY
 * town names recur elsewhere, so a place in another named state does not count.
 */
export function isWnyLocationText(text: string): boolean {
  return text.split(";").some((part) => {
    const location = separateStateCode(part);
    const states = statesNamed(location);
    if (!WNY_PLACE_PATTERN.test(location)) {
      // "Jamestown, NY": any listed WNY municipality counts once the posting
      // itself says New York, since the bare names are shared elsewhere.
      return states.includes("NY") && namedWnyMunicipality(location);
    }
    return states.length === 0 || states.includes("NY");
  });
}

function namedWnyMunicipality(location: string): boolean {
  const town = /([A-Za-z][A-Za-z .'-]*?)\s*,\s*(?:NY|New York)\b/u.exec(
    location,
  )?.[1];
  return Boolean(town && findWnyMunicipality(town.trim()));
}

/**
 * Listing-level scope check used before paying for a detail fetch. Missing or
 * summarized locations stay in scope so the detail page can decide.
 */
export function mayBeWnyListing(locationsText: string | null): boolean {
  if (!locationsText || UNRESOLVED_LOCATION_PATTERN.test(locationsText)) {
    return true;
  }
  return isWnyLocationText(locationsText);
}

export interface ListingPlace {
  original: string | null;
  display: string | null;
  city: string | null;
  region: string | null;
}

/**
 * Several WNY town names recur in other states, so a posting placed only in
 * another state is out of scope. The 43North board also lists portfolio
 * openings worldwide, so its postings must name a WNY place.
 */
export function hasRegionalEvidence(
  sourceId: string,
  { original, display, city, region }: ListingPlace,
): boolean {
  const text = [original, display, [city, region].filter(Boolean).join(", ")]
    .filter(Boolean)
    .join("; ");
  if (sourceId.startsWith(WNY_PORTFOLIO_BOARD_PREFIX)) {
    return isWnyLocationText(text);
  }
  return !text || !isOutsideNewYork(text);
}

export function isUsCountry(value: string): boolean {
  return /^(?:us|usa|united states(?: of america)?)$/iu.test(value);
}
