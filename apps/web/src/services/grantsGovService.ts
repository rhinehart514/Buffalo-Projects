// Grants.gov `search2` ingest — the federal / SBIR tail of the opportunity
// corpus. Free, no-auth public REST API (POST search2). It self-carries
// open/closed status (oppStatus + closeDate), so once normalized it
// self-maintains: a closed federal opp reads closed without any human touch.
//
// HARD RULES it obeys:
//   - It NEVER fabricates a listing, a deadline, or an award. Every field is
//     copied or faithfully transformed from the live API; an opp with no usable
//     title/url is dropped, not filled in.
//   - geography is ALWAYS "national" — this is the tail (national, open to NY).
//     It never invents a local Buffalo/WNY listing.
//   - `deadlineOrCadence` is the VERBATIM closeDate text (MM/DD/YYYY) the API
//     returns; `deadline` is the ISO form for date math only.
//
// Integration: a cron (`/api/cron/grants-gov-ingest`) caches the normalized
// results to Firestore; the served corpus merges them in at read time via a
// Firestore-backed OpportunitySource alongside the hand-seeded list.

import type { Opportunity } from "@/data/buffalo-opportunities";

const SEARCH2_URL = "https://api.grants.gov/v1/api/search2";
const REQUEST_TIMEOUT_MS = 15_000;

/** The slice we pull: SBIR/STTR + early-builder-relevant federal tech funding,
 *  posted (currently open) plus closed (so a builder still sees what they could
 *  have entered — the corpus' "past, make it count" lane). */
const DEFAULT_KEYWORD = "sbir";
const DEFAULT_OPP_STATUSES = "posted|closed";
const DEFAULT_ROWS = 50;

// ── Live API shapes (only the fields we read) ──────────────────────────────

interface Search2Hit {
  id?: unknown;
  number?: unknown;
  title?: unknown;
  agency?: unknown;
  agencyName?: unknown;
  openDate?: unknown;
  closeDate?: unknown;
  oppStatus?: unknown;
  docType?: unknown;
}

interface Search2Response {
  errorcode?: number;
  data?: {
    oppHits?: Search2Hit[];
  };
}

export interface GrantsGovQuery {
  keyword?: string;
  /** Pipe-delimited oppStatuses, e.g. "posted|closed". */
  oppStatuses?: string;
  rows?: number;
}

// ── Pure helpers (date + status mapping) ────────────────────────────────────

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

/**
 * Convert Grants.gov 'MM/DD/YYYY' to ISO 'YYYY-MM-DD'. Returns null for empty
 * or unparseable input — we never coerce a bad date into a real-looking one.
 */
export function grantsGovDateToIso(raw: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(raw.trim());
  if (!m) {
    return null;
  }
  const [, mm, dd, yyyy] = m;
  const monthNum = Number(mm);
  const dayNum = Number(dd);
  if (monthNum < 1 || monthNum > 12 || dayNum < 1 || dayNum > 31) {
    return null;
  }
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Map Grants.gov `oppStatus` (+ closeDate) onto our truthful `status` string.
 * 'posted' is open; 'closed'/'archived' read as over via the 'closed' /
 * 'deadline-passed' prefixes `targets.ts` recognizes; 'forecasted' is not yet
 * open, surfaced as unverified so it never reads as actionable-open.
 */
export function mapOppStatus(oppStatus: string): string {
  switch (oppStatus.trim().toLowerCase()) {
    case "posted":
      return "open-grants-gov";
    case "closed":
      return "closed-grants-gov";
    case "archived":
      return "closed-archived";
    case "forecasted":
      return "unverified-forecasted";
    default:
      return "unverified";
  }
}

/**
 * Normalize ONE live hit into an `Opportunity`, or null if it lacks the minimum
 * honest content (a title and an opportunity number to build a real source URL).
 * Pure: no network, no clock — `ingestedOn` (ISO) is supplied by the caller and
 * becomes `lastVerified` (the day we pulled it live = the day it was verified).
 */
export function normalizeGrantsGovHit(
  hit: Search2Hit,
  ingestedOn: string,
): Opportunity | null {
  const number = str(hit.number);
  const title = str(hit.title);
  const id = str(hit.id);
  if (!title || (!number && !id)) {
    return null;
  }

  const host = str(hit.agency) || str(hit.agencyName) || "Grants.gov";
  const closeRaw = str(hit.closeDate);
  const deadlineIso = grantsGovDateToIso(closeRaw);
  const status = mapOppStatus(str(hit.oppStatus));

  // Verbatim deadline/cadence text the builder sees — never reformatted. We
  // quote the federal closeDate as-is; with no close date it reads "Rolling".
  const deadlineOrCadence = closeRaw ? `Closes ${closeRaw}` : "Rolling";

  // Real, resolvable source URL keyed on the opportunity id — the page that
  // self-evidences this listing (no fabricated landing page).
  const sourceUrl = id
    ? `https://www.grants.gov/search-results-detail/${id}`
    : `https://www.grants.gov/search-grants?keywords=${encodeURIComponent(number)}`;

  return {
    id: `grants-gov-${id || number}`,
    name: title,
    type: "grant",
    host,
    description: number
      ? `Federal funding opportunity ${number} via Grants.gov`
      : "Federal funding opportunity via Grants.gov",
    award: "See Grants.gov listing for award details",
    deadlineOrCadence,
    eligibility: "See the Grants.gov listing for full eligibility",
    geography: "national",
    stage: "any",
    skillTags: ["research", "deep-tech", "sbir", "software", "hardware"],
    status,
    priority: "P3",
    sourceUrl,
    // The day we pulled it live IS the day it was verified open against the
    // authoritative federal source.
    lastVerified: ingestedOn,
    deadline: deadlineIso,
    isRolling: !closeRaw,
  };
}

/** Normalize a whole response payload, dropping any hit that can't be made
 *  honest. Pure over the parsed JSON + the ingest date. */
export function normalizeGrantsGovResponse(
  payload: Search2Response,
  ingestedOn: string,
): Opportunity[] {
  const hits = payload.data?.oppHits;
  if (!Array.isArray(hits)) {
    return [];
  }
  const out: Opportunity[] = [];
  for (const hit of hits) {
    const normalized = normalizeGrantsGovHit(hit, ingestedOn);
    if (normalized) {
      out.push(normalized);
    }
  }
  return out;
}

// ── Live fetch ──────────────────────────────────────────────────────────────

/**
 * Call the live search2 API and return normalized opportunities. Resilient: a
 * network error, timeout, non-200, or malformed body degrades to [] (never
 * throws) so an ingest failure leaves the curated corpus untouched.
 *
 * `now` is supplied by the caller (cron route) so `lastVerified` is the real
 * ingest day — keeping this function honest about WHEN it verified.
 */
export async function fetchGrantsGovOpportunities(
  query: GrantsGovQuery = {},
  now: Date = new Date(),
): Promise<Opportunity[]> {
  const ingestedOn = now.toISOString().slice(0, 10);
  const body = {
    rows: query.rows ?? DEFAULT_ROWS,
    keyword: query.keyword ?? DEFAULT_KEYWORD,
    oppStatuses: query.oppStatuses ?? DEFAULT_OPP_STATUSES,
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(SEARCH2_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      return [];
    }
    const payload = (await res.json()) as Search2Response;
    if (payload.errorcode !== 0) {
      return [];
    }
    return normalizeGrantsGovResponse(payload, ingestedOn);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}
