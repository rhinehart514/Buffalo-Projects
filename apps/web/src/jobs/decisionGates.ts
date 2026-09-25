import type { ConfidenceGate } from "@/services/jev";

/**
 * Every confidence gate the jobs pipeline applies to a Jev decision, in one
 * reviewed place. A decision at or above `accept` is published; anything
 * below publishes as "unstated" (or no builder fit). `reject` only splits the
 * report into "unsure" and "reject" so reviewers can see how close the misses
 * were. For duplicate postings, `accept` merges, `reject` keeps both, and the
 * band between is listed in the refresh report for a person.
 *
 * Reviewed 2026-09-25 against the calibration table from `pnpm jobs:eval`
 * (docs/typed-ingestion/entries/jev-jobs.md). Re-run the eval before moving
 * a threshold.
 */
export const JOB_DECISION_GATES = {
  // 25/26 accepted stated labels right on the eval set.
  degree: { accept: 0.8, reject: 0.5 },
  // Jev reads physical work as "on site" at 0.8-0.95 when the posting never
  // says so; at 0.95 accepted precision is 9/10 with every stated mode found.
  workMode: { accept: 0.95, reject: 0.5 },
  // 15/16 accepted right; below 0.9 academic ranks and shift numbers read as levels.
  seniority: { accept: 0.9, reject: 0.5 },
  // Not in the labeled eval; a spread rubric answer ranks as unknown.
  builderFit: { accept: 0.5, reject: 0.25 },
  samePosting: { accept: 0.9, reject: 0.2 },
} as const satisfies Record<string, ConfidenceGate>;

export type JobDecisionGates = typeof JOB_DECISION_GATES;
