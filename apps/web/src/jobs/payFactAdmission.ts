import type { JobPay } from "@buffalo/schema";

import { isPlausibleJobPay } from "./payPlausibility";
import type { PublishedJob } from "./schema";

export function admittedPayFact(
  pay: PublishedJob["facts"]["pay"],
): JobPay | null {
  return pay &&
    (pay.origin === "source-field" || pay.quote) &&
    isPlausibleJobPay(pay.value)
    ? pay.value
    : null;
}
