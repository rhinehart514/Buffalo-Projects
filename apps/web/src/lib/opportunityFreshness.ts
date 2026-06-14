// Read-time freshness for the opportunity corpus.
//
// The corpus at `data/buffalo-opportunities.ts` is AUTO-GENERATED from a CSV
// and is the source of truth — it is never rewritten by a job. But a listing
// whose `deadline` (ISO 'YYYY-MM-DD') has passed must NEVER keep reading as
// open. This module derives the *effective* status at read time from pure date
// math over `deadline` vs a caller-supplied `now`. No LLM, no network, no
// fabrication: it only ever flips an open-reading status to closed when the
// listing's own stated deadline is already in the past.
//
// Timing rule (mirrors `targets.ts`): this module NEVER reads the wall clock at
// module scope. Every function takes the `now` the caller constructs at request
// time. Defaults are applied only INSIDE functions.

import type { Opportunity } from "@/data/buffalo-opportunities";

/**
 * Status text we synthesize when date math determines a listing's stated
 * deadline has passed. Distinct from the corpus' hand-authored
 * 'deadline-passed-2026' so it's traceable to the cron/helper, not a human
 * verification. Both read as over via `targets.ts`'s 'deadline-passed' prefix.
 */
export const DEADLINE_PASSED_STATUS = "deadline-passed";

/**
 * A status string already reads as over when it begins with one of these
 * prefixes (kept in sync with `targets.ts`'s OVER_STATUS_PREFIXES). We never
 * re-flip a status that already reads as closed/over.
 */
const OVER_STATUS_PREFIXES = ["deadline-passed", "closed"] as const;

/** Parse an ISO 'YYYY-MM-DD' date as a UTC calendar day. Returns null for
 *  anything that isn't a clean leading ISO date. */
function parseIsoDay(iso: string | null): Date | null {
  if (!iso) {
    return null;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) {
    return null;
  }
  const ms = Date.parse(`${match[1]}-${match[2]}-${match[3]}T00:00:00.000Z`);
  return Number.isNaN(ms) ? null : new Date(ms);
}

function statusReadsAsOver(status: string): boolean {
  const s = status.trim().toLowerCase();
  return OVER_STATUS_PREFIXES.some((prefix) => s.startsWith(prefix));
}

/**
 * Pure date math: is this listing's stated `deadline` strictly before `now`'s
 * calendar day? A deadline IS still open on its own day — only a day that has
 * fully passed counts as over. Listings with no resolvable ISO `deadline` are
 * never flipped here (their cadence text, e.g. 'Rolling', carries the truth).
 */
export function isDeadlinePast(
  opp: Opportunity,
  now: Date = new Date(),
): boolean {
  const deadline = parseIsoDay(opp.deadline);
  if (!deadline) {
    return false;
  }
  // Compare calendar days in UTC so a same-day deadline still reads as open.
  const today = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  return deadline.getTime() < today;
}

/**
 * The status string that should actually surface for this listing right now.
 *
 * If the corpus already reads the listing as over, or there's no past ISO
 * deadline, the corpus `status` is returned UNCHANGED (verbatim trust). Only
 * when a real ISO deadline has passed AND the stored status still reads as open
 * do we flip it to `DEADLINE_PASSED_STATUS` — so a passed listing can never
 * read as open, without ever inventing or rewording an open status.
 */
export function effectiveStatus(
  opp: Opportunity,
  now: Date = new Date(),
): string {
  if (statusReadsAsOver(opp.status)) {
    return opp.status;
  }
  if (isDeadlinePast(opp, now)) {
    return DEADLINE_PASSED_STATUS;
  }
  return opp.status;
}

/**
 * Return the opportunity with its `status` reconciled to the effective
 * (date-aware) status. Identity-returns the same object when nothing changes so
 * callers can cheaply detect a flip (`result !== opp`).
 */
export function withEffectiveStatus(
  opp: Opportunity,
  now: Date = new Date(),
): Opportunity {
  const status = effectiveStatus(opp, now);
  if (status === opp.status) {
    return opp;
  }
  return { ...opp, status };
}
