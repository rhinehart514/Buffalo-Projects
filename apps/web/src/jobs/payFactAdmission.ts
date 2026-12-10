import type { JobPay } from "@buffalo/schema";

import { isPlausibleJobPay } from "./payPlausibility";
import type { PublishedJob } from "./schema";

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

/** True when pay wording describes commission, averages, OTE, bonus or tips. */
export function quotesNonBasePay(text: string | null | undefined): boolean {
  return Boolean(text) && NOT_BASE_PAY.test(text!.replace(ON_TOP_OF_BASE, ""));
}

export function admittedPayFact(
  pay: PublishedJob["facts"]["pay"],
): JobPay | null {
  return pay &&
    (pay.origin === "source-field" || pay.quote) &&
    !quotesNonBasePay(pay.quote) &&
    isPlausibleJobPay(pay.value)
    ? pay.value
    : null;
}
