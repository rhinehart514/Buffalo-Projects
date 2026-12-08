// Whether a place someone typed on their own profile is in WNY: Erie,
// Niagara, Chautauqua, Cattaraugus, Allegany, Wyoming, Genesee and Orleans
// counties (docs/product.md). Only a clear match counts; anything that names
// another state or country, or is ambiguous, claims nothing.

const COUNTIES =
  /\b(?:erie|niagara|chautauqua|cattaraugus|allegany|wyoming|genesee|orleans)\s+county\b/giu;

/** Names that mean WNY on their own. */
const STRONG_PLACES = [
  "buffalo",
  "western new york",
  "wny",
  "cheektowaga",
  "tonawanda",
  "north tonawanda",
  "williamsville",
  "getzville",
  "orchard park",
  "west seneca",
  "east aurora",
  "niagara falls",
  "olean",
  "salamanca",
  "chautauqua",
];

/** Names shared with places elsewhere: they count only beside "NY" or "New York". */
const SHARED_PLACES = [
  "amherst",
  "lackawanna",
  "hamburg",
  "lancaster",
  "clarence",
  "kenmore",
  "depew",
  "grand island",
  "lockport",
  "lewiston",
  "jamestown",
  "dunkirk",
  "fredonia",
  "batavia",
  "albion",
  "medina",
  "warsaw",
  "wellsville",
  "alfred",
  "springville",
  "elma",
];

const placeRe = (places: readonly string[]) =>
  new RegExp(
    `(?:^|[^a-z])(?:${places.map((p) => p.replace(/ /gu, "\\s+")).join("|")})(?![a-z])`,
    "iu",
  );
const STRONG_RE = placeRe(STRONG_PLACES);
const SHARED_RE = placeRe(SHARED_PLACES);
const NEW_YORK = /(?:\bnew\s+york\b|\bNY\b|\bN\.Y\.)/u;

// Every US state but New York, by name and by code, and Canada.
const OTHER_STATE_NAMES =
  /\b(?:alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|georgia|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new\s+hampshire|new\s+jersey|new\s+mexico|north\s+carolina|north\s+dakota|ohio|oklahoma|oregon|pennsylvania|rhode\s+island|south\s+carolina|south\s+dakota|tennessee|texas|utah|vermont|virginia|washington|west\s+virginia|wisconsin|wyoming|canada|ontario|quebec|uk|england|india|germany|france|australia)\b/iu;
const STATE_CODE = /(?:,|\s)\s*([A-Z]{2})\b/gu;
const US_CODES = new Set(
  "AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC ON QC BC AB".split(
    " ",
  ),
);

/** True only when a profile's place is clearly in WNY. */
export function isWnyLocation(location: string | null | undefined): boolean {
  const text = location?.trim().slice(0, 160) ?? "";
  if (!text) {
    return false;
  }
  // A county counts by name; set it aside so "Wyoming County" isn't the state.
  const counties = text.match(COUNTIES) ?? [];
  const rest = text.replace(COUNTIES, " ");
  if (OTHER_STATE_NAMES.test(rest)) {
    return false;
  }
  for (const match of rest.matchAll(STATE_CODE)) {
    if (US_CODES.has(match[1]!)) {
      return false;
    }
  }
  return (
    counties.length > 0 ||
    STRONG_RE.test(rest) ||
    (SHARED_RE.test(rest) && NEW_YORK.test(rest))
  );
}

/** The one line a WNY place on GitHub becomes; nothing else about place is said. */
export const WNY_PLACE_LINE = "Buffalo area, per GitHub profile";
