import { describe, expect, it } from "vitest";

import { compactPay } from "./compactPay";

describe("compactPay", () => {
  it.each([
    ["$120,000–$205,000 a year", "$120–205K/yr"],
    ["$164,500–$274,100 a year", "$164.5–274.1K/yr"],
    ["$24.50–$30.00 an hour", "$24.50–30/hr"],
    ["$18.00 an hour", "$18/hr"],
    ["$85,500 a year", "$85.5K/yr"],
    ["Up to $45,000 a year", "Up to $45K/yr"],
    ["From $16.00 an hour", "From $16/hr"],
    ["$125–$160 a day", "$125–160/day"],
    ["$62,353.20–$62,400 a year", "$62.35–62.4K/yr"],
    ["Competitive", "Competitive"],
    // The source's own wording is never cut or given a unit.
    ["$140 - $230 per 6 hr day", "$140 - $230 per 6 hr day"],
    [
      "$4,500 per 3 credit hour course (employer’s wording)",
      "$4,500 per 3 credit hour course (employer’s wording)",
    ],
  ])("shortens %s", (pay, expected) => {
    expect(compactPay(pay)).toBe(expected);
  });
});
