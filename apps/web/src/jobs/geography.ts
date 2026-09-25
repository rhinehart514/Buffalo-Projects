const WNY_PLACE_PATTERN =
  /\b(?:buffalo|amherst|cheektowaga|tonawanda|williamsville|west seneca|orchard park|hamburg|lackawanna|lancaster|depew|east aurora|clarence|lockport|lewiston|niagara falls|north tonawanda|grand island|getzville|blasdell|kenmore|akron|alden|angola|springville|dunkirk|fredonia|olean|batavia|erie county|niagara county|western new york|wny)\b/i;

// Workday summarizes multi-location postings as "3 Locations"; only the
// detail page can say whether one of them is in WNY.
const UNRESOLVED_LOCATION_PATTERN = /^\s*\d+\s+locations?\s*$/i;

/** True when free-text location names a Western New York place. */
export function isWnyLocationText(text: string): boolean {
  return WNY_PLACE_PATTERN.test(text);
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
