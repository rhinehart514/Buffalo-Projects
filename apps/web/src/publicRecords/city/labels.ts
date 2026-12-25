import { editDistance, titled } from "./address";

/** Zone names from the city's Green Code (Unified Development Ordinance). */
const ZONES = new Map<string, string>(
  Object.entries({
    "N-1D": "Downtown/Regional Hub",
    "N-1C": "Mixed-Use Core",
    "N-1S": "Secondary Employment Center",
    "N-2C": "Mixed-Use Center",
    "N-2E": "Mixed-Use Edge",
    "N-2R": "Residential",
    "N-3C": "Mixed-Use Center",
    "N-3E": "Mixed-Use Edge",
    "N-3R": "Residential",
    "N-4-30": "Single-Family",
    "N-4-50": "Single-Family",
    "D-R": "Residential Campus",
    "D-M": "Medical Campus",
    "D-E": "Educational Campus",
    "D-S": "Strip Retail",
    "D-C": "Flex Commercial",
    "D-IL": "Light Industrial",
    "D-IH": "Heavy Industrial",
    "D-OS": "Square",
    "D-OG": "Green",
    "D-ON": "Natural",
    "C-M": "Metro Rail",
    "C-R": "Rail",
    "C-W": "Waterfront",
  }),
);

export function zoneName(code: string): string | null {
  return ZONES.get(code) ?? null;
}

/** The permit office's codes, read against the work each one describes. */
const PERMITS = new Map<string, string>(
  Object.entries({
    "COO-COC": "Certificate of occupancy",
    "ELEC-GC": "Electrical, with construction",
    GC: "General construction",
    "NEW COM": "New commercial",
    "NEW RESI": "New residential",
    "SWIM POOL": "Swimming pool",
    FENDRIVE: "Fence or driveway",
    GARSHED: "Garage or shed",
    INTBLDOUT: "Interior build-out",
    OUTDORCAFE: "Outdoor cafe",
    PARKINGLOT: "Parking lot",
    "PLAN-COPY": "Copy of plans",
    "PLUMB-GC": "Plumbing, with construction",
    "REP-PLANS": "Repair with plans",
    TEAROUT: "Interior tear-out",
    TOWERSATT: "Tower or antenna",
  }),
);

export function permitType(code: string): string {
  return PERMITS.get(code) ?? titled(code);
}

const REVIEWS = new Map<string, string>(
  Object.entries({
    PRESERVATION: "Preservation district review",
    LANDMARK: "Landmark review",
    ZONING: "Zoning Board of Appeals",
    MAJORSITE: "Major site plan",
    MINORSITE: "Minor site plan",
    SUBDIVISION: "Subdivision",
    CITYWIDE: "Citywide site plan",
  }),
);

export function reviewName(code: string): string {
  return REVIEWS.get(code) ?? titled(code);
}

export function reviewResult(value: string): string {
  return value.toLowerCase() === "appcond"
    ? "Approved with conditions"
    : titled(value);
}

/** What people call a trade, where the city's list says something else. */
const ALIASES: readonly (readonly [RegExp, string])[] = [
  [/\b(?:airbnbs?|vrbo|vacation rentals?)\b/u, "short term rental"],
  [
    /\b(?:grocery|groceries|grocer|corner store|convenience|bodega)\b/u,
    "food store",
  ],
  [/\b(?:bakery|bakeries|baker)\b/u, "bakers"],
  [/\b(?:laundromats?|laundry|launderette)\b/u, "laundry"],
  [/\b(?:vapes?|vape shops?|smoke|cigars?|cigarettes?)\b/u, "tobacco"],
  [/\b(?:thrift|vintage|used goods|secondhand|resale)\b/u, "second hand"],
  [/\b(?:butchers?)\b/u, "meat"],
  [/\b(?:takeout|take-out|carry ?out)\b/u, "take out"],
  [/\b(?:pool halls?)\b/u, "billiard"],
  [/\b(?:peddlers?|vendor cart|street vendors?)\b/u, "peddler"],
];

const FILLER = new Set(
  "a an and business businesses city for i in license licence licensed licenses my of open opening permit shop shops store stores the to want yard".split(
    " ",
  ),
);

const wordsOf = (value: string) =>
  value
    .toLowerCase()
    .split(/[^a-z0-9]+/u)
    .filter(Boolean);
const singular = (word: string) =>
  word.length > 3 && /[^s]s$/u.test(word) ? word.slice(0, -1) : word;

/**
 * The city license types a trade names. A spelling slip is read only when no
 * type starts with the word as typed. Nothing matched means nothing: the
 * caller lists the types.
 */
export function matchLicenseTypes(
  trade: string,
  types: readonly string[],
): string[] {
  const asked = ALIASES.reduce(
    (text, [spoken, city]) => text.replace(spoken, city),
    trade.toLowerCase(),
  );
  const all = wordsOf(asked);
  const words = all.filter((word) => !FILLER.has(word)).map(singular);
  const wanted = words.length ? words : all.map(singular);
  if (!wanted.length) {
    return [];
  }
  const having = (same: (typed: string, listed: string) => boolean) =>
    types.filter((type) => {
      const listed = wordsOf(type);
      return wanted.every((typed) => listed.some((word) => same(typed, word)));
    });
  const exact = having((typed, listed) =>
    typed.length > 2 ? listed.startsWith(typed) : listed === typed,
  );
  return exact.length
    ? exact
    : having(
        (typed, listed) =>
          typed.length > 4 &&
          editDistance(typed, singular(listed)) <= (typed.length > 7 ? 2 : 1),
      );
}
