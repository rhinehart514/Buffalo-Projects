/**
 * What is worth reading for Buffalo Projects, as code. The engine reads widely
 * and keeps every observation; this rule decides what earns acquisition
 * priority and what becomes work for an agent. The prose version and its
 * corrections live in docs/runbooks/regional-discovery.md.
 *
 * The rule names what is out rather than what is in: discovery explores
 * broadly (operating model), so an unanticipated record type stays worth
 * reading. Out: municipal service requests (311 data) and page furniture.
 */
export const WORTH_READING_REVISION = "2026-11-19";

const PAGE_FURNITURE = new Set([
  "webpage",
  "website",
  "collectionpage",
  "breadcrumblist",
  "listitem",
  "itemlist",
  "imageobject",
  "audioobject",
  "postaladdress",
  "searchaction",
  "map",
  "filter",
  "chart",
  "rich",
]);

export function isWorthReadingType(type: string): boolean {
  const trimmed = type.trim();
  if (/\(req_serv\)$/i.test(trimmed)) {
    return false;
  }
  const local = trimmed.split(/[/#:]/).pop()?.toLowerCase() ?? "";
  return local !== "" && !PAGE_FURNITURE.has(local);
}

/** Open-data catalog categories that hold municipal service and street data. */
const OUT_DATASET_CATEGORIES = new Set([
  "quality of life",
  "transportation",
  "recreation",
  "public safety",
]);

/**
 * Corrections: datasets in a kept category that a pass judged not worth
 * reading. Each entry names the dataset so the next reader can check it.
 */
export const OUT_DATASETS = new Map([
  ["c6ci-rzpg", "NYS Environmental Remediation Sites"],
  ["u44d-k5fk", "NYS Spill Incidents"],
  ["vgue-bamz", "NYS Orphaned Wells"],
  ["ephi-ffu6", "NYS Combined Sewer Overflows"],
  ["pteg-c78n", "NYS Bulk Storage Facilities"],
  ["g5a2-qa6a", "NYS Municipal Wastewater Treatment Plants"],
  ["dapt-ejhb", "NYS Waste Tire Abatement Sites"],
  ["absp-7rbm", "NYS Aquatic Biological Monitoring Sampling Locations"],
  ["9yjx-h3yi", "NYS Bird Conservation Areas"],
]);

export function isWorthReadingDatasetCategory(
  category: string | null | undefined,
): boolean {
  return (
    !category || !OUT_DATASET_CATEGORIES.has(category.trim().toLowerCase())
  );
}

/** The Socrata dataset id in a /resource/ or /api/views/ URL. */
export function socrataDatasetId(url: string): string | null {
  return (
    /\/(?:resource|api\/views)\/([a-z0-9]{4}-[a-z0-9]{4})(?:\.json)?(?:[?#]|$)/.exec(
      url,
    )?.[1] ?? null
  );
}

const SOCIAL_HOSTS =
  /(?:^|\.)(?:facebook|linkedin|twitter|x|instagram|pinterest|youtube|tiktok|threads)\.com$/i;

export const RATE_LIMIT_PARK_MS = 7 * 86_400_000;

export function isRateLimited(httpStatus: number | null | undefined): boolean {
  return httpStatus === 429;
}

export interface FailureFacts {
  url: string;
  reason: string;
  httpStatus?: number | null;
  /** 0 for seeds and the existing jobs and events registries. */
  depth: number;
  /** Successful reads before this failure. */
  observations: number;
}

/**
 * A failed read is worth an agent's time only when the source mattered: it is
 * a seed or registry source, or it has produced records before. Robots
 * refusals are policy, social networks refuse crawlers, and a 429 parks itself.
 */
export function failureRule(facts: FailureFacts): string | null {
  if (facts.reason.startsWith("robots_")) {
    return "robots refused the read; that is policy, not a fault";
  }
  if (isRateLimited(facts.httpStatus)) {
    return "429 parks the source for 7 days";
  }
  let host = "";
  try {
    host = new URL(facts.url).hostname;
  } catch {
    return "not a valid URL";
  }
  if (SOCIAL_HOSTS.test(host)) {
    return "social networks refuse crawlers";
  }
  if (facts.depth > 0 && facts.observations === 0) {
    return "a crawled link that never produced a record";
  }
  return null;
}

/** A source with no read records yet is reusable infrastructure only when it looks like an API, feed or catalog. */
export function integrationWorthInvestigating(
  depth: number,
  reason: string,
): boolean {
  return depth === 0 || /\bapi\b|feed|catalog|metadata/i.test(reason);
}

/**
 * A source worth searching for the system behind it, even before it states a
 * record: a seed or registry source, or a careers or events listing page. A
 * careers page with no structured data is exactly where a hiring system hides.
 */
export function isListingSource(url: string, depth: number): boolean {
  if (depth === 0) {
    return true;
  }
  try {
    return /\/(?:careers?|jobs|employment|events|calendar)(?:\/search)?\/?$/i.test(
      new URL(url).pathname,
    );
  } catch {
    return false;
  }
}
