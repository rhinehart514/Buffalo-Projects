import { factWorkMode } from "./facts";
import { employerPayRange } from "./payFactAdmission";
import type { PublishedJob } from "./schema";

/**
 * How completely each source's postings state the facts people filter on.
 * "Stated" follows the public API: pay is the employer's own posted rate that
 * `payDisclosed=true` filters on, work mode is the published `workMode`
 * (posting first, accepted classification second), employment type is not
 * "unknown", and the posted date is the source's own `postedAt`. The rest
 * are quote-backed posting statements (`postingStatements.ts`).
 */
export const COMPLETENESS_FIELDS = [
  "pay",
  "workMode",
  "employmentType",
  "postedDate",
  "shift",
  "hoursPerWeek",
  "license",
  "entryLevel",
  "benefits",
  "signOnBonus",
] as const;
export type CompletenessField = (typeof COMPLETENESS_FIELDS)[number];

export const COMPLETENESS_FIELD_LABELS: Record<CompletenessField, string> = {
  pay: "pay",
  workMode: "work mode",
  employmentType: "employment type",
  postedDate: "posted date",
  shift: "shift",
  hoursPerWeek: "weekly hours",
  license: "required license",
  entryLevel: "entry level",
  benefits: "benefits",
  signOnBonus: "sign-on bonus",
};

export type FieldCounts = Record<CompletenessField, number>;

export interface SourceCompleteness {
  sourceId: string;
  /** The source's credited organization, as the first posting names it. */
  organization: string | null;
  postings: number;
  stated: FieldCounts;
}

function emptyCounts(): FieldCounts {
  return Object.fromEntries(
    COMPLETENESS_FIELDS.map((field) => [field, 0]),
  ) as FieldCounts;
}

export function statedFields(
  job: PublishedJob,
): Record<CompletenessField, boolean> {
  return {
    pay: employerPayRange(job) !== null,
    workMode: factWorkMode(job) !== "unknown",
    employmentType: job.employmentType !== "unknown",
    postedDate: Boolean(job.postedAt),
    shift: job.facts.shifts.length > 0,
    hoursPerWeek: job.facts.hoursPerWeek !== null,
    license: job.facts.licenses.length > 0,
    entryLevel: job.facts.entryLevel !== null,
    benefits: job.facts.benefits.length > 0,
    signOnBonus: job.facts.signOnBonus !== null,
  };
}

/** Share rounded to four places; null with nothing to divide by. */
export function share(count: number, of: number): number | null {
  return of > 0 ? Math.round((count / of) * 10_000) / 10_000 : null;
}

/** Completeness for every source with at least one posting, largest first. */
export function completenessBySource(
  jobs: readonly PublishedJob[],
): SourceCompleteness[] {
  const bySource = new Map<string, SourceCompleteness>();
  for (const job of jobs) {
    let entry = bySource.get(job.sourceId);
    if (!entry) {
      entry = {
        sourceId: job.sourceId,
        organization: job.source.organization,
        postings: 0,
        stated: emptyCounts(),
      };
      bySource.set(job.sourceId, entry);
    }
    entry.postings += 1;
    const stated = statedFields(job);
    for (const field of COMPLETENESS_FIELDS) {
      if (stated[field]) {
        entry.stated[field] += 1;
      }
    }
  }
  return [...bySource.values()].sort(
    (left, right) =>
      right.postings - left.postings ||
      left.sourceId.localeCompare(right.sourceId),
  );
}

export function totalCompleteness(sources: readonly SourceCompleteness[]): {
  postings: number;
  stated: FieldCounts;
} {
  const stated = emptyCounts();
  let postings = 0;
  for (const source of sources) {
    postings += source.postings;
    for (const field of COMPLETENESS_FIELDS) {
      stated[field] += source.stated[field];
    }
  }
  return { postings, stated };
}

/** A drop of more than 20 percentage points in one field's stated share... */
export const COMPLETENESS_DRIFT_POINTS = 0.2;
/** ...in a source with at least this many postings both before and after. */
export const COMPLETENESS_DRIFT_MIN_POSTINGS = 10;

export interface CompletenessDrift {
  sourceId: string;
  organization: string | null;
  field: CompletenessField;
  previousShare: number;
  currentShare: number;
  previousPostings: number;
  currentPostings: number;
}

/**
 * Fields whose stated share fell past the threshold since the previous
 * snapshot. A collector that stops reading a field usually shows up here
 * before anyone notices the pages.
 */
export function completenessDrift(
  previous: readonly PublishedJob[],
  current: readonly PublishedJob[],
  options: { points?: number; minPostings?: number } = {},
): CompletenessDrift[] {
  const points = options.points ?? COMPLETENESS_DRIFT_POINTS;
  const minPostings = options.minPostings ?? COMPLETENESS_DRIFT_MIN_POSTINGS;
  const before = new Map(
    completenessBySource(previous).map((source) => [source.sourceId, source]),
  );
  const drifts: CompletenessDrift[] = [];
  for (const now of completenessBySource(current)) {
    const then = before.get(now.sourceId);
    if (!then || then.postings < minPostings || now.postings < minPostings) {
      continue;
    }
    for (const field of COMPLETENESS_FIELDS) {
      const previousShare = then.stated[field] / then.postings;
      const currentShare = now.stated[field] / now.postings;
      // A small epsilon keeps an exact 20-point drop from flagging on float noise.
      if (previousShare - currentShare > points + 1e-9) {
        drifts.push({
          sourceId: now.sourceId,
          organization: now.organization ?? then.organization,
          field,
          previousShare: share(then.stated[field], then.postings) ?? 0,
          currentShare: share(now.stated[field], now.postings) ?? 0,
          previousPostings: then.postings,
          currentPostings: now.postings,
        });
      }
    }
  }
  return drifts;
}

function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

/** One line per drop, for the refresh log and the triage issue. */
export function describeCompletenessDrift(drift: CompletenessDrift): string {
  return `${drift.organization ?? drift.sourceId} (${drift.sourceId}): ${COMPLETENESS_FIELD_LABELS[drift.field]} stated on ${percent(drift.currentShare)} of ${drift.currentPostings} postings, down from ${percent(drift.previousShare)} of ${drift.previousPostings}`;
}
