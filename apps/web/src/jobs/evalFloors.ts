import type { runClassificationEval } from "./classificationEval";
import { PUBLISHED_DECISIONS } from "./decisionGates";
import type { runJobFactsEval, StatementEvalResult } from "./factsEval";
import type { runOccupationEval } from "./occupationEval";
import { PUBLISHED_STATEMENTS, STATEMENT_FIELDS } from "./postingStatements";

/** The least precision a published fact may have. */
export const PUBLISHED_PRECISION_FLOOR = 0.95;

export function jobEvalFailures(
  facts: Awaited<ReturnType<typeof runJobFactsEval>>,
  classifications: Awaited<ReturnType<typeof runClassificationEval>>,
  occupations: Awaited<ReturnType<typeof runOccupationEval>>,
  statements: StatementEvalResult,
  published: Record<
    keyof typeof PUBLISHED_DECISIONS,
    boolean
  > = PUBLISHED_DECISIONS,
): string[] {
  const failures: string[] = [];
  const floor = (name: string, actual: number, minimum: number) => {
    if (!Number.isFinite(actual) || actual < minimum) {
      failures.push(`${name}: ${actual} below ${minimum}`);
    }
  };
  for (const field of ["pay", "experience", "skills"] as const) {
    floor(`facts.${field}.precision`, facts.all.fields[field].precision, 0.95);
    floor(`facts.${field}.recall`, facts.all.fields[field].recall, 0.95);
  }
  floor("facts.deadline.precision", facts.all.fields.deadline.precision, 1);
  floor(
    "facts.skillRequirementAccuracy",
    facts.all.skillRequirementAccuracy,
    0.9,
  );
  // No field publishes below the floor on held-out postings
  // (docs/architecture.md). One below it is off in `PUBLISHED_DECISIONS`.
  if (published.descriptionPay) {
    floor(
      "holdout.pay.precision",
      facts.holdout.fields.pay.precision,
      PUBLISHED_PRECISION_FLOOR,
    );
  }
  for (const [field, accuracy] of [
    ["degree", 0.9],
    ["workMode", 0.95],
    ["seniority", 0.9],
  ] as const) {
    floor(
      `classifications.${field}.publishedAccuracy`,
      classifications.fields[field].publishedAccuracy,
      accuracy,
    );
    if (published[field]) {
      floor(
        `classifications.${field}.acceptedPrecision`,
        classifications.fields[field].acceptedPrecision,
        PUBLISHED_PRECISION_FLOOR,
      );
    }
  }
  floor("occupations.proposalRecall", occupations.proposalRecall, 1);
  floor("occupations.rawAccuracy", occupations.rawAccuracy, 0.85);
  floor("occupations.accepted", occupations.accepted, 23);
  floor("occupations.acceptedPrecision", occupations.acceptedPrecision, 0.95);
  // Posting statements: every published field holds the floor on the
  // held-out postings and on the whole set. Work mode is always published.
  for (const field of ["workMode", ...STATEMENT_FIELDS] as const) {
    if (field === "workMode" || PUBLISHED_STATEMENTS[field]) {
      for (const split of ["holdout", "all"] as const) {
        floor(
          `statements.${split}.${field}.precision`,
          statements[split].fields[field].precision,
          PUBLISHED_PRECISION_FLOOR,
        );
      }
    }
  }
  if (occupations.tech.falsePositives !== 0) {
    failures.push(
      `occupations.tech.falsePositives: ${occupations.tech.falsePositives}`,
    );
  }
  return failures;
}
