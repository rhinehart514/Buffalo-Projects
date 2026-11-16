/**
 * ZIP codes for JobPosting `jobLocation.address.postalCode`.
 *
 * Google flags job pages whose address has no `postalCode` (a non-critical
 * Search Console issue). Most sources state only a town ("Alden, NY"), so a
 * code is filled only when the posting itself fixes it:
 *
 * 1. The posting's own text gives its town, NY and a ZIP together
 *    ("Buffalo, New York 14202"), and names no other ZIP for that town.
 * 2. The town is one USPS delivers under a single street ZIP, so naming the
 *    town names the code. Towns that span several ZIPs (Buffalo, Amherst,
 *    Cheektowaga, Tonawanda, Niagara Falls) are never filled this way, and
 *    towns whose ZIPs USPS files under another city name (Kenmore,
 *    Lackawanna, West Seneca, Williamsville) are left out too.
 *
 * Otherwise the code stays unknown and is left out, never guessed.
 */

/**
 * WNY towns with one street-delivery ZIP. Checked 2026-11-09 against the
 * GeoNames-derived `zipcodes` npm dataset (8.0.0): each town is the primary
 * city of exactly this ZIP, apart from a PO-box-only ZIP noted beside it.
 */
const SINGLE_ZIP_TOWNS = new Map(
  Object.entries({
    akron: "14001",
    alden: "14004",
    angola: "14006",
    batavia: "14020", // 14021 is PO boxes only
    boston: "14025",
    clarence: "14031",
    "clarence center": "14032",
    corfu: "14036",
    depew: "14043",
    derby: "14047",
    dunkirk: "14048",
    "east aurora": "14052",
    eden: "14057",
    elma: "14059",
    fredonia: "14063",
    getzville: "14068",
    gowanda: "14070",
    "grand island": "14072",
    hamburg: "14075",
    holland: "14080",
    jamestown: "14701", // 14702 is PO boxes only
    "lake view": "14085",
    lakewood: "14750",
    lancaster: "14086",
    "le roy": "14482",
    lewiston: "14092",
    lockport: "14094", // 14095 is PO boxes only
    marilla: "14102",
    medina: "14103",
    newfane: "14108",
    "north tonawanda": "14120",
    olean: "14760",
    "orchard park": "14127",
    ransomville: "14131",
    salamanca: "14779",
    sanborn: "14132",
    springville: "14141",
    wellsville: "14895",
    wilson: "14172",
    youngstown: "14174",
  }),
);

function townKey(town: string): string {
  return town.trim().replace(/\s+/gu, " ").toLowerCase();
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
}

/** Text of an HTML description, with tags and common entities removed. */
function plainText(html: string): string {
  return html
    .replace(/<[^>]*>/gu, " ")
    .replace(/&nbsp;|&#160;/gu, " ")
    .replace(/&amp;/gu, "&")
    .replace(/\s+/gu, " ");
}

/**
 * The ZIP the posting's own text gives right after its town and state, when
 * it gives exactly one. A second, different ZIP for the same town (two
 * offices) means the text doesn't settle it.
 */
export function statedPostalCode(
  town: string,
  descriptionHtml: string | null,
): string | null {
  if (!descriptionHtml || !town.trim()) {
    return null;
  }
  const pattern = new RegExp(
    `\\b${escapeRegExp(town.trim()).replace(/\s+/gu, "\\s+")},?\\s+(?:NY|N\\.Y\\.|New York),?\\s+(1[0-4]\\d{3})(?:-\\d{4})?\\b`,
    "giu",
  );
  const codes = new Set(
    [...plainText(descriptionHtml).matchAll(pattern)].map((match) => match[1]),
  );
  return codes.size === 1 ? ([...codes][0] ?? null) : null;
}

/** The ZIP of a New York town that USPS delivers under one street ZIP. */
export function singleZipTownPostalCode(town: string): string | null {
  return SINGLE_ZIP_TOWNS.get(townKey(town)) ?? null;
}

/**
 * The posting's ZIP: the one its source states, else one its own text gives
 * for its town, else the single ZIP of its town. Only for New York towns.
 */
export function jobPostalCode(
  stated: string | null,
  town: string | null,
  region: string | undefined,
  descriptionHtml: string | null,
): string | undefined {
  if (stated) {
    return stated;
  }
  if (!town || region !== "NY") {
    return undefined;
  }
  return (
    statedPostalCode(town, descriptionHtml) ??
    singleZipTownPostalCode(town) ??
    undefined
  );
}
