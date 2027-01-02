import { PAY_PERIODS, type JobPay } from "@buffalo/schema";

import { isPlausibleJobPay, isPlausiblePay } from "./payPlausibility";
import type { Compensation, JobFacts } from "./schema";

/**
 * What counts as the employer's own pay. The site, the jobs API, MCP, the CSV
 * files, the job history and the monthly editions all read it from here.
 */

/**
 * Money that is not the employer's base pay: commission, an average, on-target
 * earnings, a bonus or tips. "$2,003 average monthly commission" and "earn
 * $47,000 to $75,000, including … commission" describe what someone might
 * make, not what the employer pays.
 */
const NOT_BASE_PAY =
  /\b(?:commissions?|average|avg|on[- ]target|bonus(?:es)?|tips|gratuit(?:y|ies))\b|\bOTE\b/iu;

/**
 * An extra added on top of a stated base: "$40-80 per hour plus commission",
 * "$23-$25 per hour + commission". The base before it is still the employer's.
 */
const ON_TOP_OF_BASE =
  /(?:\bplus|\+)\s+(?:[^\s.;]+\s+){0,3}?(?:commissions?|bonus(?:es)?|tips|gratuit(?:y|ies))\b/giu;

/** Words that name an amount as the base itself: "Starting Wage: $27.50". */
const NAMES_BASE_PAY =
  /\b(?:(?:starting|base|hourly|pay|salary|wage) (?:pay|rate|range|wage|salary)|rate of pay|salary|wages?)\b/iu;

/**
 * True when pay wording describes commission, averages, OTE, bonus or tips.
 *
 * A quote often carries the sentences around the amount. When the amount's own
 * sentence names it as base pay, the others don't count against it: Aldi's
 * "Average Hours: 38 hours per week / Starting Wage: $27.50 per hour" is a
 * wage, and Andersen's "This position earns commission in addition to base
 * pay. Your hourly rate will be $18/hr" is an hourly rate.
 */
export function quotesNonBasePay(text: string | null | undefined): boolean {
  if (!text) {
    return false;
  }
  const words = text.replace(ON_TOP_OF_BASE, "");
  if (!NOT_BASE_PAY.test(words)) {
    return false;
  }
  const amounts = words
    .split(/\n+|(?<=[.!?])\s+(?=[A-Z*•])/u)
    .filter((sentence) => /\$\s?\d/u.test(sentence));
  return (
    amounts.length === 0 ||
    amounts.some(
      (sentence) =>
        NOT_BASE_PAY.test(sentence) || !NAMES_BASE_PAY.test(sentence),
    )
  );
}

/** The parts of a hiring system's pay field every snapshot version carries. */
export type PayField = Pick<
  Compensation,
  "original" | "currency" | "min" | "max" | "period" | "provenance"
>;

/** A job's pay field and the pay read from its posting, as a snapshot holds them. */
export interface PayEvidence {
  readonly compensation: PayField | null;
  readonly facts: { readonly pay: JobFacts["pay"] };
}

/** The pay field, unless it is an estimate or its words describe other money. */
export function employerPayField(field: PayField | null): PayField | null {
  return field &&
    field.provenance !== "estimated" &&
    !quotesNonBasePay(field.original)
    ? field
    : null;
}

function isPayPeriod(value: string): value is JobPay["period"] {
  return PAY_PERIODS.some((period) => period === value);
}

/** The employer's pay field as a fact, when it states a real rate. */
export function sourceFieldPay(compensation: PayField | null): JobFacts["pay"] {
  const field = employerPayField(compensation);
  if (
    field === null ||
    field.currency === null ||
    !isPayPeriod(field.period) ||
    !isPlausiblePay(field.min, field.max, field.period)
  ) {
    return null;
  }
  return {
    value: {
      min: field.min,
      max: field.max,
      period: field.period,
      currency: field.currency,
    },
    quote: field.original,
    origin: "source-field",
  };
}

/**
 * Pay the employer posted, as amounts a reader can compare, with where it was
 * read: the hiring system's pay field when it is a rate, else the range quoted
 * from the employer's description. Null when the employer posted no pay, or
 * posted it in a form that is not a rate. Never an estimate.
 */
export function employerPayFact(job: PayEvidence): JobFacts["pay"] {
  const field = sourceFieldPay(job.compensation);
  if (field) {
    return field;
  }
  const { pay } = job.facts;
  return pay &&
    (pay.origin === "source-field" || pay.quote) &&
    !quotesNonBasePay(pay.quote) &&
    isPlausibleJobPay(pay.value)
    ? pay
    : null;
}

export function employerPayRange(job: PayEvidence): JobPay | null {
  return employerPayFact(job)?.value ?? null;
}
