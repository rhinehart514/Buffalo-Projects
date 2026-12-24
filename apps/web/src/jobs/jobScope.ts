import { isRegisteredWnyCompany, jobSourcePolicy } from "./sourceRegistry";

import {
  isOutsideNewYork,
  isUsCountry,
  isWnyLocationText,
  usStateCode,
} from "@/places/geography";
import { ORGANIZATION_SOURCE_PREFIX } from "@/publicData/jobIds";

interface ListingPlace {
  original: string | null;
  display: string | null;
  city: string | null;
  region: string | null;
}

/**
 * Which postings Buffalo Projects lists, and which of them count as Western
 * New York's labor market. The rule is written for people on
 * /methodology/jobs-and-events; change both together.
 *
 * - "wny": the posting names a WNY place (or, for an employer's own WNY
 *   source, names no place outside New York). Listed and counted.
 * - "remote-us": 100% remote, open to applicants in the United States, at a
 *   WNY company, and names no WNY place. Listed, labeled Remote, and left out
 *   of every WNY count (monthly jobs report, Tech Hiring Pulse, town pages).
 * - "outside": anything else, including on-site or hybrid roles elsewhere and
 *   remote roles limited to other countries. Not listed.
 */
export type JobScope = "wny" | "remote-us" | "outside";

/** The fields every snapshot version carries that the scope reads. */
export interface ScopedListing {
  readonly sourceId: string;
  readonly workMode: string;
  readonly location: ListingPlace & { readonly country?: string | null };
}

/**
 * True when a source's employers are WNY companies: an Organization on
 * Buffalo Projects, or a source registered as one in `sourceDefinitions.json`.
 * Each registered employer or public body is verified to hire in WNY (its
 * `geography` field), and 43North's board lists only portfolio companies,
 * which 43North requires to operate in Buffalo. Additions and removals are
 * logged in `coverageLog.ts`.
 */
export function isWnyCompanySource(sourceId: string): boolean {
  return (
    sourceId.startsWith(ORGANIZATION_SOURCE_PREFIX) ||
    isRegisteredWnyCompany(sourceId)
  );
}

/** Every way the source worded the place, as the place rules read it. */
export function listingPlaceText({
  original,
  display,
  city,
  region,
}: ListingPlace): string {
  return [original, display, [city, region].filter(Boolean).join(", ")]
    .filter(Boolean)
    .join("; ");
}

const NAMES_UNITED_STATES = /\bunited states\b/iu;
/** Upper case only, so "us" in running text does not count. */
const NAMES_US = /\bU\.?S\.?A?\b/u;
const REMOTE_WORD = /\bremote\b/iu;

/** A posting the source marks remote, or whose location says remote and nothing else contradicts. */
function isRemote(listing: ScopedListing): boolean {
  if (listing.workMode === "remote") {
    return true;
  }
  return (
    listing.workMode === "unknown" &&
    REMOTE_WORD.test(listingPlaceText(listing.location))
  );
}

/**
 * Open to applicants in the United States: the source states the US as the
 * country, or the location names the United States or a US state. A remote
 * posting that names no country ("Remote") or only another one is not.
 */
export function isUsEligible(location: ScopedListing["location"]): boolean {
  const country = location.country?.trim();
  if (country) {
    return isUsCountry(country);
  }
  const text = listingPlaceText(location);
  if (NAMES_UNITED_STATES.test(text) || NAMES_US.test(text)) {
    return true;
  }
  return text
    .split(/[;,]/u)
    .some((part) => usStateCode(part.replace(/\([^)]*\)/gu, "")) !== null);
}

/** Remote, US-eligible, at a WNY company, and not placed in WNY. */
export function isRemoteUsAtWnyCompany(listing: ScopedListing): boolean {
  return (
    isRemote(listing) &&
    isUsEligible(listing.location) &&
    isWnyCompanySource(listing.sourceId) &&
    !isWnyLocationText(listingPlaceText(listing.location))
  );
}

function scopeOf(listing: ScopedListing, mustNamePlace: boolean): JobScope {
  const place = listingPlaceText(listing.location);
  if (isWnyLocationText(place)) {
    return "wny";
  }
  if (isRemote(listing)) {
    return isRemoteUsAtWnyCompany(listing) ? "remote-us" : "outside";
  }
  // Several WNY town names recur in other states, so a posting placed only
  // in another state is out of scope.
  return mustNamePlace || (place && isOutsideNewYork(place))
    ? "outside"
    : "wny";
}

export function jobScope(listing: ScopedListing): JobScope {
  return scopeOf(
    listing,
    jobSourcePolicy(listing.sourceId)?.requiresPlaceEvidence ?? false,
  );
}

/**
 * The same rule when a posting is first read, before a person can check it:
 * unless the source lists only local openings, the posting has to name its
 * WNY place.
 */
export function isCollectedPlace(listing: ScopedListing): boolean {
  return (
    jobSourcePolicy(listing.sourceId)?.localInventory === true ||
    scopeOf(listing, true) !== "outside"
  );
}

/** Listed on Buffalo Projects: in WNY, or remote in the US at a WNY company. */
export function isInCoverage(listing: ScopedListing): boolean {
  return jobScope(listing) !== "outside";
}

/** Counted in WNY labor-market figures; remote roles are reported apart. */
export function countsInWnyLaborMarket(listing: ScopedListing): boolean {
  return jobScope(listing) === "wny";
}
