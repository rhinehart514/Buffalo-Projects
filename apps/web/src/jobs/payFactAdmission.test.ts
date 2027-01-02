import { describe, expect, it } from "vitest";

import { quotesNonBasePay } from "./payFactAdmission";

describe("quotesNonBasePay", () => {
  it.each([
    "**Average Hours:** 38 hours per week  \n**Starting Wage:** $27.50 per hour",
    "This position earns commission in addition to base pay. Your hourly rate will be $18/hr plus bonuses.",
    "The typical salary range for this position is $62,000 to $72,000. The salary is negotiable. You may also earn a bonus.",
    "Pay Range: $20.00 - $24.00 per hour\nEligible for an annual bonus",
    "$23-$25 per hour + commission",
  ])("keeps base pay: %s", (quote) => {
    expect(quotesNonBasePay(quote)).toBe(false);
  });

  it.each([
    "$2,003 average monthly commission",
    "Our new Retail Sales Consultants earn between $47,000 to $75,000, including hourly rate and commission",
    "This is a commission role. You can make $80,000 in your first year.",
    "On-target earnings:\n$120,000",
    "Average driver pay rate is $1,309 per week",
    "Base salary $60,000 incl. commission",
    "Starting wage $18. Average tips bring it to $25.",
  ])("drops other money: %s", (quote) => {
    expect(quotesNonBasePay(quote)).toBe(true);
  });
});
