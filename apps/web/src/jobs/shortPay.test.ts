import { describe, expect, it } from "vitest";

import { employerPayWords, shortPay } from "./shortPay";

describe("shortPay", () => {
  it.each([
    ["$24.50–$30.00 an hour", "$24.50–30/hr"],
    ["$3,375. - $4,093. (employer’s wording)", "$3,375–4,093"],
    ["$2558-$2685.9 Stipend (employer’s wording)", "$2,558–2,685.90 stipend"],
    ["18.03/hr - $21/hr", "$18.03–21/hr"],
    ["$140-150", "$140–150"],
    ["Starting $43.034/Hourly", "From $43.034/hr"],
    ["$16.5 Substitute", "$16.50 substitute"],
    // The employer wrote "annually" beside an hourly-looking amount; its word
    // is shown, never turned into our unit.
    [
      "20.02 to 22.82 USD Annually (employer’s wording)",
      "$20.02–22.82 annually",
    ],
    ["51,870 - 77,805 USD a year (posted as “per hour”)", "$51,870–77,805/yr"],
    [
      "Salary Range: $4,500 per 3 credit hour course (employer’s wording)",
      "$4,500 per 3 credit hour course",
    ],
    ["$140 - $230 per 6 hr day", "$140–230 per 6 hr day"],
    [
      "Step 1 MA - $55,550 through Step 8 MA - $59,750",
      "Step 1 MA - $55,550 through Step 8 MA - $59,750",
    ],
    [
      "Please note the pay range for this position starts as listed in the job posting, step 1",
      "In the posting",
    ],
  ])("reads %s as %s", (pay, expected) => {
    expect(shortPay(pay)).toBe(expected);
  });

  it("keeps the employer's full words for the page only when it tidied them", () => {
    expect(employerPayWords("$3,375. - $4,093. (employer’s wording)")).toBe(
      "$3,375. - $4,093.",
    );
    expect(employerPayWords("$24.50–$30.00 an hour")).toBeNull();
    expect(employerPayWords("$140")).toBeNull();
  });
});
