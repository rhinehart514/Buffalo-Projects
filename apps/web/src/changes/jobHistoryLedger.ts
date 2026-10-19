import "server-only";

import { JobHistorySchema, type JobHistory } from "./jobHistory";
import { jobKey, type JobIdentity } from "./jobs";
import {
  listedAtSourceStart,
  medianDaysListed,
  type DaysListed,
} from "./listingTenure";

import historyJson from "@/data/job-history.json";
import { collectionSlug } from "@/jobs/publicIndex";

let parsed: JobHistory | null = null;

/** The committed job history, parsed on first use. Server-only: it is large. */
function jobHistory(): JobHistory {
  parsed ??= JobHistorySchema.parse(historyJson);
  return parsed;
}

/**
 * Median days listed for the employer behind `/jobs/employer/<slug>`, matched
 * the way that page groups openings: Western New York postings whose employer
 * name has the same slug. Null below the minimum sample.
 */
export function employerDaysListed(slug: string): DaysListed | null {
  return medianDaysListed(
    jobHistory(),
    (record) =>
      record.regional &&
      record.employer !== null &&
      collectionSlug(record.employer) === slug,
  );
}

/** See `listedAtSourceStart`, for a published job. */
export function jobListedAtSourceStart(job: JobIdentity): string | null {
  return listedAtSourceStart(jobHistory(), jobKey(job));
}
