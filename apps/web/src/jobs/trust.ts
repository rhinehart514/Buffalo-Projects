import { type JobPay } from "@buffalo/schema";

import { employerDisplayKey } from "./employerIdentity";
import { sourceFieldPay } from "./facts";
import { cleanPayWording, formatCompensation } from "./formatCompensation";
import {
  formatPay,
  inEmployerWording,
  type JobSourceConfirmation,
} from "./listingTrust";
import { admittedPayFact, quotesNonBasePay } from "./payFactAdmission";
import { isPlausiblePay, PLAUSIBLE_PAY } from "./payPlausibility";
import type { CompensationPeriod, JobSourceRun, PublishedJob } from "./schema";

/**
 * Proof a job seeker can check before applying. Every claim here is limited to
 * what the snapshot recorded: a source run, the posting's own fields, or the
 * first-seen ledger. Nothing is estimated.
 */

interface SnapshotRunEvidence {
  readonly generatedAt: string;
  readonly sourceRuns: readonly JobSourceRun[];
}

// A list read confirms every job against the same snapshot; index its runs once.
const runsBySource = new WeakMap<
  readonly JobSourceRun[],
  ReadonlyMap<string, JobSourceRun>
>();

function sourceRun(
  runs: readonly JobSourceRun[],
  sourceId: string,
): JobSourceRun | undefined {
  let index = runsBySource.get(runs);
  if (!index) {
    const bySource = new Map<string, JobSourceRun>();
    for (const run of runs) {
      if (!bySource.has(run.sourceId)) {
        bySource.set(run.sourceId, run);
      }
    }
    runsBySource.set(runs, bySource);
    index = bySource;
  }
  return index.get(sourceId);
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
  const run = sourceRun(snapshot.sourceRuns, job.sourceId);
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
      employerDisplayKey(job.source.organization) ===
        employerDisplayKey(employer),
    sourceUrl: job.source.sourceUrl ?? job.source.url ?? null,
  };
}

const STATED_PERIOD =
  /\s*(?:(?<![A-Za-z])(?:per|an?)|\/)\s*(hour|hr|day|week|month|year|yr|annum)\b\.?/iu;
const PERIOD_WORDS = new Map<string, CompensationPeriod>([
  ["hour", "hour"],
  ["hr", "hour"],
  ["day", "day"],
  ["week", "week"],
  ["month", "month"],
  ["year", "year"],
  ["yr", "year"],
  ["annum", "year"],
]);

/**
 * Employer wording whose amounts no rate of its stated period could be.
 * Catholic Health posts nurse anesthetist pay as "200,366 - 300,539 per
 * hour": six-figure amounts are a year's salary, never an hour's, so the
 * period is restated and the posted one named beside it. Amounts that fit no
 * reading that clearly lose the period instead of misstating it.
 */
function inEmployerWordingChecked(text: string): string {
  const stated = STATED_PERIOD.exec(text);
  const period = stated
    ? PERIOD_WORDS.get(stated[1]!.toLowerCase())
    : undefined;
  const amounts = [...text.matchAll(/\d[\d,]*(?:\.\d+)?/gu)].map((match) =>
    Number(match[0].replaceAll(",", "")),
  );
  if (
    !stated ||
    !period ||
    amounts.length === 0 ||
    amounts.length > 2 ||
    isPlausiblePay(amounts[0]!, amounts[1] ?? null, period)
  ) {
    return inEmployerWording(text);
  }
  const [low, high] = [Math.min(...amounts), Math.max(...amounts)];
  const withoutPeriod = text.replace(STATED_PERIOD, "").replace(/\s+/gu, " ");
  // Hourly pay tops out at $500 (PLAUSIBLE_PAY); a five- or six-figure
  // "hourly" amount is out by a factor no misread rate reaches.
  const clearlyYearly =
    period === "hour" &&
    low >= PLAUSIBLE_PAY.year[0] &&
    isPlausiblePay(low, high, "year");
  return clearlyYearly
    ? `${withoutPeriod.trim()} a year (posted as “per ${stated[1]}”)`
    : inEmployerWording(withoutPeriod.trim());
}

/**
 * Wording that states an amount once markup is gone: a pay field of
 * "<p>&nbsp;</p>" is an empty editor box, and "Please note the pay range
 * for this position starts as listed in the job posting" is a note about
 * pay, not pay the employer posted.
 */
function statesAmount(text: string | null): boolean {
  return Boolean(
    text
      ?.replace(/<[^>]*>/gu, " ")
      .replace(/&[#\w]+;/gu, " ")
      .match(/\p{N}/u),
  );
}

/**
 * Pay the employer published: the hiring system's pay field, else the range
 * quoted from the employer's own description. Null means the employer did not
 * post pay. Never an estimate: a pay field marked estimated,
 * or wording about commission, averages, OTE, bonus or tips, is not the
 * employer's stated pay.
 */
export function employerStatedPay(
  job: Pick<PublishedJob, "compensation" | "facts">,
): string | null {
  const compensation = job.compensation;
  if (
    compensation &&
    compensation.provenance !== "estimated" &&
    !quotesNonBasePay(compensation.original)
  ) {
    const { min, max, period, original } = compensation;
    const hasAmounts = min !== null || max !== null;
    // A rate this site read, or plain amounts with no stated period.
    const readAsRate =
      hasAmounts && (period === "unknown" || isPlausiblePay(min, max, period));
    const zeroOnly =
      hasAmounts && [min, max].every((value) => value === null || value <= 0);
    if (!zeroOnly && (readAsRate || statesAmount(original))) {
      const structured = formatCompensation(job as PublishedJob);
      if (structured !== "Not listed") {
        // Pay the employer posted that is not a rate ("$4,500 per 3 credit
        // hour course") is shown as written, and said to be.
        return readAsRate
          ? structured
          : inEmployerWordingChecked(cleanPayWording(original ?? structured));
      }
    }
  }
  const stated = admittedPayFact(job.facts.pay);
  return stated ? formatPay(stated) : null;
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
  return admittedPayFact(job.facts.pay);
}
