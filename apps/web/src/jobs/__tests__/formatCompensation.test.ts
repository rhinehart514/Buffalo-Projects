import { describe, expect, it } from "vitest";

import { compactPay } from "@/jobs/compactPay";

import { cleanPayWording, formatCompensation } from "../formatCompensation";
import type { Compensation, PublishedJob } from "../schema";

function pay(
  original: string,
  min: number | null,
  max: number | null,
  period: Compensation["period"],
): PublishedJob {
  return {
    compensation: {
      original,
      currency: "USD",
      min,
      max,
      period,
      provenance: "disclosed",
      annualMin: null,
      annualMax: null,
      annualization: "not_available",
    },
  } as PublishedJob;
}

// Pay fields as hiring systems sent them to the live site on 12/15, with
// the amounts and period each collector read.
describe("formatCompensation", () => {
  it.each([
    [
      "90000.00 to 110000.00 (USD) Annually",
      90_000,
      110_000,
      "year",
      "$90,000–$110,000 a year",
      "$90–110K/yr",
    ],
    [
      "Up to 45000.00 (USD) Annually",
      null,
      45_000,
      "year",
      "Up to $45,000 a year",
      "Up to $45K/yr",
    ],
    [
      "67415.78 to 112359.63 (USD) Annually",
      67_415.78,
      112_359.63,
      "year",
      "$67,415.78–$112,359.63 a year",
      "$67.4–112.4K/yr",
    ],
    [
      "36.73 - 55.09 USD per hour",
      36.73,
      55.09,
      "hour",
      "$36.73–$55.09 an hour",
      "$36.73–55.09/hr",
    ],
    [
      "Base Wage: $16-$22.50/hour",
      16,
      22.5,
      "hour",
      "$16.00–$22.50 an hour",
      "$16–22.50/hr",
    ],
    [
      "From $100671 to $126875 Annually",
      100_671,
      126_875,
      "year",
      "$100,671–$126,875 a year",
      "$100.7–126.9K/yr",
    ],
    ["$18.9 Per Hour", 18.9, 18.9, "hour", "$18.90 an hour", "$18.90/hr"],
    [
      "68,972 - 103,448 USD per year",
      68_972,
      103_448,
      "year",
      "$68,972–$103,448 a year",
      "$69–103.4K/yr",
    ],
    ["$18 - $19 / hour", 18, 19, "hour", "$18–$19 an hour", "$18–19/hr"],
    [
      "20.54 to 23.26 (USD) Hourly",
      20.54,
      23.26,
      "hour",
      "$20.54–$23.26 an hour",
      "$20.54–23.26/hr",
    ],
    [
      "Up to 18 (USD) Hourly",
      null,
      18,
      "hour",
      "Up to $18 an hour",
      "Up to $18/hr",
    ],
    [
      "From $25.22 to $25.22 Hourly",
      25.22,
      25.22,
      "hour",
      "$25.22 an hour",
      "$25.22/hr",
    ],
    ["$125-$160 Per Day", 125, 160, "day", "$125–$160 a day", "$125–160/day"],
    [
      "$20.21 p/hr. - $23.71 p/hr.",
      20.21,
      23.71,
      "hour",
      "$20.21–$23.71 an hour",
      "$20.21–23.71/hr",
    ],
    ["Base Wage: $16-$18/hr.", 16, 18, "hour", "$16–$18 an hour", "$16–18/hr"],
    [
      "Starting annual salary: $52,387",
      52_387,
      null,
      "year",
      "From $52,387 a year",
      "From $52.4K/yr",
    ],
    [
      "Starting $16.00/hr- commensurate with experience",
      16,
      16,
      "hour",
      "From $16 an hour",
      "From $16/hr",
    ],
    [
      "Base Wage: $85,000+/yr.",
      85_000,
      85_000,
      "year",
      "From $85,000 a year",
      "From $85K/yr",
    ],
    [
      "$17.50/hr Plus Generous Benefits Package",
      17.5,
      17.5,
      "hour",
      "$17.50 an hour",
      "$17.50/hr",
    ],
    [
      "Base Wage: $62,353.20- $62,400.00",
      62_353.2,
      62_400,
      "year",
      "$62,353.20–$62,400.00",
      "$62.35–62.4K",
    ],
    // No period in the text: none is shown, whatever the collector guessed.
    ["$24.34 - $27.34", 24.34, 27.34, "hour", "$24.34–$27.34", "$24.34–27.34"],
    [
      "$29.32 STARTING - $35.18 FULL",
      29.32,
      35.18,
      "hour",
      "$29.32–$35.18",
      "$29.32–35.18",
    ],
    ["$48,800", 48_800, 48_800, "year", "$48,800", "$48.8K"],
    [
      "Salary Range: $55,000 - $65,000",
      55_000,
      65_000,
      "year",
      "$55,000–$65,000",
      "$55–65K",
    ],
  ] as const)("%s", (original, min, max, period, full, compact) => {
    const shown = formatCompensation(pay(original, min, max, period));
    expect(shown).toBe(full);
    expect(compactPay(shown)).toBe(compact);
  });

  it.each([
    // The amounts read don't match the text: the text stands.
    ["$140-150", 150, 150, "day", "$140-150"],
    ["18.03/hr - $21.00/hr", 21, 21, "hour", "18.03/hr - $21/hr"],
    // A third number, or words that qualify the amounts.
    ["$140 - $230 per 6 hr day", 140, 230, "day", "$140 - $230 per 6 hr day"],
    ["$25.2 Substitute", 25.2, 25.2, "hour", "$25.2 Substitute"],
    [
      "$21707-$43414 Substitute",
      21_707,
      43_414,
      "year",
      "$21707-$43414 Substitute",
    ],
    [
      "Certified $135 daily and Non-Certified $125 daily",
      125,
      135,
      "day",
      "Certified $135 daily and Non-Certified $125 daily",
    ],
    [
      "$55,550 step 1 - step 8 $59,750 prorated",
      55_550,
      59_750,
      "year",
      "$55,550 step 1 - step 8 $59,750 prorated",
    ],
    // Cents a cents format would round away.
    [
      "Starting: $25.175/Hourly",
      25.175,
      null,
      "hour",
      "Starting: $25.175/Hourly",
    ],
    [
      "Grade 5 ($22.8087 – $28.0310)",
      22.8087,
      28.031,
      "hour",
      "Grade 5 ($22.8087 – $28.0310)",
    ],
    // A period that disagrees with the one read.
    ["$44000 Per Year", 44_000, 44_000, "hour", "$44000 Per Year"],
    [
      "Salary Range: $4,500 per 3 credit hour course",
      4_500,
      4_500,
      "year",
      "Salary Range: $4,500 per 3 credit hour course",
    ],
  ] as const)(
    "keeps %s in the source's words",
    (original, min, max, period, cleaned) => {
      const shown = formatCompensation(pay(original, min, max, period));
      expect(shown).toBe(cleaned);
      expect(compactPay(shown)).toBe(cleaned);
    },
  );
});

describe("cleanPayWording", () => {
  it("removes markup, (USD) and empty cents, and keeps every word", () => {
    expect(cleanPayWording("Up to 45000.00 (USD) Annually")).toBe(
      "Up to 45000 USD Annually",
    );
    expect(cleanPayWording("<div><i>Please note the pay range</i></div>")).toBe(
      "Please note the pay range",
    );
    expect(cleanPayWording("Grade 5 ($22.8087 – $28.0310)")).toBe(
      "Grade 5 ($22.8087 – $28.0310)",
    );
  });
});
