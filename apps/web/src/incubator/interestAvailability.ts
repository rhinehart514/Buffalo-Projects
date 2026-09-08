import "server-only";

export const COHORT_INTEREST_UNAVAILABLE_MESSAGE =
  "Cohort signup is temporarily unavailable. Please check back later.";

/** Intake stays enabled unless an operator explicitly disables it. */
export function isCohortInterestEnabled(): boolean {
  return process.env["COHORT_INTEREST_ENABLED"] !== "false";
}
