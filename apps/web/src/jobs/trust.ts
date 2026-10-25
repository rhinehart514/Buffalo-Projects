import { sourceFieldPay } from "./facts";
import {
  formatPay,
  inEmployerWording,
  type JobSourceConfirmation,
} from "./listingTrust";
import { isPlausibleJobPay, isPlausiblePay } from "./payPlausibility";
import { formatCompensation } from "./publicIndex";
import type { JobPay, JobSourceRun, PublishedJob } from "./schema";

/**
 * Proof a job seeker can check before applying. Every claim here is limited to
 * what the snapshot recorded: a source run, the posting's own fields, or the
 * first-seen ledger. Nothing is estimated.
 */

interface SnapshotRunEvidence {
  readonly generatedAt: string;
  readonly sourceRuns: readonly JobSourceRun[];
}

function validTime(value: string | null | undefined): value is string {
  return Boolean(value) && !Number.isNaN(new Date(value as string).getTime());
}

/**
 * What this snapshot proves about the job still being listed. Only a healthy
 * run of the job's own source, with the job collected in it, counts as
 * current; anything else reports the last time the source showed it.
 */
export function jobSourceConfirmation(
  job: Pick<
    PublishedJob,
    "sourceId" | "employer" | "source" | "checkedAt" | "evidenceBasis"
  >,
  snapshot: SnapshotRunEvidence,
): JobSourceConfirmation {
  const run = snapshot.sourceRuns.find(
    (entry) => entry.sourceId === job.sourceId,
  );
  const employer = job.employer ?? job.source.organization ?? "the employer";
  const sourceName = job.source.organization ?? employer;
  const current =
    run?.status === "healthy" &&
    job.evidenceBasis !== "retained-after-failure" &&
    validTime(run.lastSuccessfulAt);
  const at = current
    ? (run.lastSuccessfulAt as string)
    : ([run?.lastSuccessfulAt, job.checkedAt].filter(validTime).sort().at(0) ??
      snapshot.generatedAt);
  return {
    state: current ? "current" : "last",
    at,
    sourceName,
    sourceIsEmployer:
      job.source.organization === null ||
      normalizeName(job.source.organization) === normalizeName(employer),
    sourceUrl: job.source.sourceUrl ?? job.source.url ?? null,
  };
}

/** "Calspan LLC" and "Calspan" are the same employer: legal suffixes drop. */
function normalizeName(value: string): string {
  return value
    .toLocaleLowerCase()
    .replace(
      /[,.]?\s+(?:inc|llc|l\.l\.c|corp|corporation|co|company|ltd|lp|llp|pllc|pc)\.?$/u,
      "",
    )
    .replace(/[^a-z0-9]+/g, "");
}

/**
 * Pay the employer published: the hiring system's pay field, else the range
 * quoted from the employer's own description. Null means the employer did not
 * post pay. Never an estimate.
 */
export function employerStatedPay(
  job: Pick<PublishedJob, "compensation" | "facts">,
): string | null {
  const compensation = job.compensation;
  if (compensation) {
    const { min, max, period, original } = compensation;
    const hasAmounts = min !== null || max !== null;
    // A rate this site read, or plain amounts with no stated period.
    const readAsRate =
      hasAmounts && (period === "unknown" || isPlausiblePay(min, max, period));
    const zeroOnly =
      hasAmounts && [min, max].every((value) => value === null || value <= 0);
    if (!zeroOnly && (readAsRate || original)) {
      const structured = formatCompensation(job as PublishedJob);
      if (structured !== "Not listed") {
        // Pay the employer posted that is not a rate ("$4,500 per 3 credit
        // hour course") is shown as written, and said to be.
        return readAsRate ? structured : inEmployerWording(structured);
      }
    }
  }
  const stated = job.facts.pay;
  return stated &&
    (stated.origin === "source-field" || stated.quote) &&
    isPlausibleJobPay(stated.value)
    ? formatPay(stated.value)
    : null;
}

/**
 * The same employer-posted pay as `employerStatedPay`, as amounts a reader
 * can compare: the hiring system's pay field when it is a rate, else the
 * range quoted from the employer's description. Null when the employer posted
 * no pay, or posted it in a form that is not a rate. Never an estimate.
 */
export function employerPostedPayRange(
  job: Pick<PublishedJob, "compensation" | "facts">,
): JobPay | null {
  if (employerStatedPay(job) === null) {
    return null;
  }
  const field = sourceFieldPay(job.compensation);
  if (field) {
    return field.value;
  }
  const stated = job.facts.pay;
  return stated &&
    (stated.origin === "source-field" || stated.quote) &&
    isPlausibleJobPay(stated.value)
    ? stated.value
    : null;
}
