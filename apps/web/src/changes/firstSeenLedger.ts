import "server-only";

import { FirstSeenLedgerSchema, type FirstSeenLedger } from "./firstSeen";
import { jobKey, type JobIdentity } from "./jobs";

import ledgerJson from "@/data/first-seen.json";

/** The committed ledger. Server-only: it lists every job and event key. */
export const FIRST_SEEN_LEDGER: FirstSeenLedger =
  FirstSeenLedgerSchema.parse(ledgerJson);

/**
 * When Buffalo Projects first published a job: its ledger entry, or the
 * snapshot's own `generatedAt` when the ledger has not folded that snapshot in
 * yet, which is the time the ledger records for it.
 */
export function jobFirstSeenAt(
  job: JobIdentity,
  snapshotGeneratedAt: string,
  ledger: FirstSeenLedger = FIRST_SEEN_LEDGER,
): string {
  return ledger.jobs[jobKey(job)]?.firstSeenAt ?? snapshotGeneratedAt;
}
