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
