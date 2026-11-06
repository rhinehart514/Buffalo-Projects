import { type JobPay } from "@buffalo/schema";

import type { CompensationPeriod } from "./schema";

/**
 * The range a real rate falls in, per pay period. A value outside it is a
 * misread or a placeholder, never pay: a company's revenue, a purchase limit,
 * "62,353.20" split into 62 and 353.20, or a hiring system's "$0.00".
 *
 * - hour $5–$500: under the federal tipped cash wage floor is not a wage; over
 *   $500 is a day or a contract total.
 * - day $40–$5,000, week $200–$20,000, month $800–$100,000: the hourly band
 *   scaled, with room for per-diem clinicians and executives.
 * - year $10,000–$5,000,000: a part-time annual stipend can be low, but four
 *   digits a year is an hourly or monthly figure read as annual.
 * - semester $500–$100,000: an adjunct course load to a full term's salary.
 *
 * Per-course and per-credit pay ("$4,500 per 3 credit hour course") has no
 * period here. It is shown as the employer wrote it and never becomes a
 * structured rate.
 */
export const PLAUSIBLE_PAY = {
  hour: [5, 500],
  day: [40, 5_000],
  week: [200, 20_000],
  month: [800, 100_000],
  year: [10_000, 5_000_000],
  semester: [500, 100_000],
} as const satisfies Record<
  Exclude<CompensationPeriod, "unknown">,
  readonly [number, number]
>;

/** A range whose top is more than this many times its bottom is not one range. */
const MAX_RANGE_RATIO = 10;

/**
 * True when every stated amount is a plausible rate for the period and a
 * range is one range. Zero, negative and unknown-period amounts are not.
 */
export function isPlausiblePay(
  min: number | null,
  max: number | null,
  period: CompensationPeriod,
): boolean {
  if (period === "unknown") {
    return false;
  }
  const [low, high] = PLAUSIBLE_PAY[period];
  const amounts = [min, max].filter((value): value is number => value !== null);
  if (amounts.length === 0) {
    return false;
  }
  if (!amounts.every((value) => value >= low && value <= high)) {
    return false;
  }
  return min === null || max === null || max <= min * MAX_RANGE_RATIO;
}

/** `isPlausiblePay` for a structured pay fact. */
export function isPlausibleJobPay(pay: JobPay): boolean {
  return isPlausiblePay(pay.min, pay.max, pay.period);
}

/** 18.92 × 2080 is 39353.600000000006 in floating point; publish 39353.6. */
export function roundToCents(value: number): number {
  return Math.round(value * 100) / 100;
}
