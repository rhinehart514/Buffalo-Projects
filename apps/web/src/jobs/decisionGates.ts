import type { ConfidenceGate } from "@/services/jev";
import type { SelectionRule } from "@/services/propose";

/**
 * Every confidence gate the jobs pipeline applies to a Jev decision, in one
 * reviewed place. A decision at or above `accept` is published; anything
 * below publishes as "unstated" (or no builder fit). `reject` only splits the
 * report into "unsure" and "reject" so reviewers can see how close the misses
 * were. For duplicate postings, `accept` merges, `reject` keeps both, and the
 * band between is listed in the refresh report for a person.
 *
 * Reviewed 2026-09-25 against the calibration table from `pnpm jobs:eval`. Re-run the eval before moving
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
  // Jev's pick among proposed O*NET occupations (occupationCoding.ts). On 32
  // labeled postings (2026-09-29) 22/23 accepted codes are defensible and
  // every pick at 0.9 or above was; below 0.7 Jev is usually split between
  // neighboring codes (network vs. systems administrator) or reading only
  // the employer's boilerplate. The one accepted miss is a lathe machinist
  // coded as a lathe operator at 0.81.
  occupation: { accept: 0.7, reject: 0.4 },
  samePosting: { accept: 0.9, reject: 0.2 },
  // Not in the labeled eval. Only a reject counts as a dead signal, and a
  // job leaves after two in a row, so the reject bar is set low.
  acceptingApplications: { accept: 0.8, reject: 0.1 },
} as const satisfies Record<string, ConfidenceGate>;

/**
 * Which of Jev's decisions publish. A published one holds
 * `PUBLISHED_PRECISION_FLOOR` (95%) in `pnpm jobs:eval` (`evalFloors.ts`);
 * one below it stays off, kept in the snapshot but stripped at read
 * (`withPublishedDecisions`), until its eval passes. Measured 2026-12-15 on
 * the committed recordings:
 */
export const PUBLISHED_DECISIONS = {
  // Pay Jev picks from a posting's description: held-out precision 90.9%
  // (20/22). Pay from the hiring system's own fields is code, and publishes.
  descriptionPay: false,
  // 25/26 accepted right, 96.2%.
  degree: true,
  // 9/10 accepted right, 90.0%. A work mode the posting or its hiring system
  // states is code, and publishes.
  workMode: false,
  // 15/16 accepted right, 93.8%.
  seniority: false,
} as const satisfies Record<string, boolean>;

/**
 * How Jev's picks among proposed spans become description facts (see
 * `selectOne` / `selectEach` in `src/services/propose.ts`). Pay and deadline
 * publish one span that reaches `floor` and leads every span with a different
 * value by `margin`; experience and skills keep every span at or above
 * `floor` (experience then publishes the smallest number of years).
 *
 * Tuned 2026-09-25 by `tuneRules` (best F0.5, strictest tied rule) on the
 * tune half of 52 labeled postings; `pnpm jobs:eval` prints the held-out
 * numbers. Re-run it before moving a value.
 */
export const JOB_FACT_RULES = {
  // Pay spans at 0.5-0.7 are the labeled pay 27% of the time; the margin
  // only has to separate two plausible ranges, which the location
  // preference usually settles first.
  pay: { floor: 0.3, margin: 0.05 },
  // No labeled experience span scored below the floor; decoys ("18 years of
  // age", "within 10 years") score under 0.1.
  experience: { floor: 0.5, margin: 0 },
  // 161 of 162 skill mentions at or above 0.3 name a labeled skill.
  skills: { floor: 0.3, margin: 0 },
  // A bonus window ("apply between July 20 and November 30") scores 0.5-0.8.
  deadline: { floor: 0.8, margin: 0.3 },
} as const satisfies Record<string, SelectionRule>;

export type JobFactRules = {
  -readonly [K in keyof typeof JOB_FACT_RULES]: SelectionRule;
};
