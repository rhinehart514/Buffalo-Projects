import type { LedgerFields } from "./schema";

import { DAY_MS } from "@/time/duration";

/**
 * The first-seen ledger for one source. Each read folds the records the
 * source lists now into what was known before:
 *
 * - a record seen for the first time gets `firstSeenAt` = this read;
 * - a record seen again keeps its `firstSeenAt` and takes the source's
 *   current fields (a status can change while it is pending);
 * - a record the source stopped listing keeps its last fields and gets
 *   `leftListAt` = the first read it was missing from; if it comes back, it
 *   is listed again with its original `firstSeenAt`.
 *
 * Records that left more than `RETAIN_LEFT_DAYS` ago are dropped, so the
 * file stays small while a year of daily series survives. The fold is
 * idempotent: the same read applied twice changes nothing but `lastSeenAt`.
 */
export const RETAIN_LEFT_DAYS = 400;

export interface LedgerRecord {
  id: string;
  ledger: LedgerFields;
}

export function advanceRecordLedger<Current extends { id: string }>(
  previous: ReadonlyArray<Current & LedgerRecord>,
  current: readonly Current[],
  retrievedAt: string,
): Array<Current & LedgerRecord> {
  const known = new Map(previous.map((record) => [record.id, record]));
  const seen = new Set<string>();
  const next: Array<Current & LedgerRecord> = [];
  for (const record of current) {
    if (seen.has(record.id)) {
      continue;
    }
    seen.add(record.id);
    const before = known.get(record.id);
    next.push({
      ...record,
      ledger: {
        firstSeenAt: before
          ? earlier(before.ledger.firstSeenAt, retrievedAt)
          : retrievedAt,
        lastSeenAt: retrievedAt,
        leftListAt: null,
      },
    });
  }
  const cutoff = Date.parse(retrievedAt) - RETAIN_LEFT_DAYS * DAY_MS;
  for (const record of previous) {
    if (seen.has(record.id)) {
      continue;
    }
    const leftListAt = record.ledger.leftListAt ?? retrievedAt;
    if (Date.parse(leftListAt) < cutoff) {
      continue;
    }
    next.push({ ...record, ledger: { ...record.ledger, leftListAt } });
  }
  return next.sort((a, b) => a.id.localeCompare(b.id));
}

function earlier(a: string, b: string): string {
  return Date.parse(a) <= Date.parse(b) ? a : b;
}

/**
 * A read that suddenly lists far fewer records than the ledger holds as
 * listed is held, not folded: a partial response must never mark the rest
 * as having left. Returns the reason to hold, or null to go on.
 */
export function implausibleRead(
  listedBefore: number,
  listedNow: number,
  { minimumShare = 0.5 }: { minimumShare?: number } = {},
): string | null {
  if (listedNow === 0 && listedBefore > 0) {
    return `the source listed no records; the ledger holds ${listedBefore}`;
  }
  if (listedBefore >= 20 && listedNow < listedBefore * minimumShare) {
    return `the source listed ${listedNow} records, under ${Math.round(
      minimumShare * 100,
    )}% of the ${listedBefore} listed on the last read`;
  }
  return null;
}
