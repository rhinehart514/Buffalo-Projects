import { describe, expect, it } from "vitest";

import { quotesNonBasePay } from "./payFactAdmission";

describe("quotesNonBasePay", () => {
  it.each([
    "**Average Hours:** 38 hours per week  \n**Starting Wage:** $27.50 per hour",
    "This position earns commission in addition to base pay. Your hourly rate will be $18/hr plus bonuses.",
    "The typical salary range for this position is $62,000 to $72,000. The salary is negotiable. You may also earn a bonus.",
    "Pay Range: $20.00 - $24.00 per hour\nEligible for an annual bonus",
    "$23-$25 per hour + commission",
    "Salary: $60,000 per year. This does not include commission.",
    "Hourly rate: $19.00. Benefits include an annual bonus.",
    "Starting wage: $17.50\nTips are extra",
    "Pay range: $74,000 - $93,000 per year. Our total compensation also includes a bonus.",
    "Base salary: $60,000 per year. This position includes an annual bonus in addition to base salary.",
    "Base salary: $60,000 per year as part of our total compensation package. You may also earn a bonus.",
    "As part of our total compensation package, base salary is $60,000. You may also earn a bonus.",
    "Hourly rate: $20.00. This role includes commission.",
    "The total compensation for this role is $60,000 - $70,000.",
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
    "Salary: $60,000 per year. This includes commission.",
    "Salary: $60,000 per year\nIncludes commission and bonus",
    "Wage: $25 per hour. Tips included.",
    "Salary range: $70,000 - $90,000. The range reflects average commissions.",
    "Base pay: $55,000. Compensation is commission based.",
    "Hourly rate: $28.00 (Inclusive of tips)",
    "Salary: $80,000. That figure is an average.",
    "A reasonable estimate of total compensation for this role ranges between $45,000 - $90,000/Year and is a combination of base salary plus earned commissions.",
    "This job includes a base rate plus commissions. Total Potential Annual Earnings: $55,500 - $60,000",
    "Total Target Cash Pay Range: $57,600 - $100,900, inclusive of target incentives",
    "Guaranteed Base Salary + Commission. Typical first year earnings $40,000 - $52,000",
    "The anticipated gross pay compensation range is $74,000 to $93,000 per year ($58K-$72K base annual salary, plus commission)",
    "The annual salary range is $60,000 - $90,000 in total compensation. Eligible for bonuses.",
    "Salary: $60,000. This includes base pay in addition to commission.",
    "Starting wage $18. Average tips bring it to $25.",
  ])("drops other money: %s", (quote) => {
    expect(quotesNonBasePay(quote)).toBe(true);
  });
});
