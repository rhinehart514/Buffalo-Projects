import { JOB_COLLECTOR_CONFIGS } from "./collectorConfigs";
import {
  hasRegionalEvidence,
  isWnyLocationText,
  usStateCode,
  type ListingPlace,
} from "./geography";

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
 * The 43North board lists openings at 43North portfolio companies only, and
 * 43North requires the companies it invests in to operate in Buffalo.
 */
export const WNY_PORTFOLIO_BOARD_PREFIX = "43north-jobs-";

/**
 * The employer registry: every source in `collectorConfigs.ts` is an
 * employer or public body verified to hire in WNY (its `geography` field).
 * Together with the 43North board this is the coverage universe; additions
 * and removals are logged in `coverageLog.ts`.
 */
const REGISTRY_SOURCE_IDS: ReadonlySet<string> = new Set(
  JOB_COLLECTOR_CONFIGS.map(
    (config) =>
      ("sourceId" in config ? config.sourceId : undefined) ??
      config.canonicalSourceId,
  ),
);

/** True when a source's employers are WNY companies (see the two lists above). */
export function isWnyCompanySource(sourceId: string): boolean {
  return (
    sourceId.startsWith(WNY_PORTFOLIO_BOARD_PREFIX) ||
    REGISTRY_SOURCE_IDS.has(sourceId)
  );
}

function locationText({
  original,
  display,
  city,
  region,
}: ScopedListing["location"]): string {
  return [original, display, [city, region].filter(Boolean).join(", ")]
    .filter(Boolean)
    .join("; ");
}

const US_COUNTRY = /^(?:us|usa|united states(?: of america)?)$/iu;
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
    REMOTE_WORD.test(locationText(listing.location))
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
    return US_COUNTRY.test(country);
  }
  const text = locationText(location);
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
    !isWnyLocationText(locationText(listing.location))
  );
}

export function jobScope(listing: ScopedListing): JobScope {
  if (isWnyLocationText(locationText(listing.location))) {
    return "wny";
  }
  if (isRemote(listing)) {
    return isRemoteUsAtWnyCompany(listing) ? "remote-us" : "outside";
  }
  return hasRegionalEvidence(listing.sourceId, listing.location)
    ? "wny"
    : "outside";
}

/** Listed on Buffalo Projects: in WNY, or remote in the US at a WNY company. */
export function isInCoverage(listing: ScopedListing): boolean {
  return jobScope(listing) !== "outside";
}

/** Counted in WNY labor-market figures; remote roles are reported apart. */
export function countsInWnyLaborMarket(listing: ScopedListing): boolean {
  return jobScope(listing) === "wny";
}
