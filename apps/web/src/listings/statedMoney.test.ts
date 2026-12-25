import { describe, expect, it } from "vitest";

import { moneyChanged } from "./statedMoney";

import { formatDollars } from "@/funding/display";
import { compactPay } from "@/jobs/compactPay";
import { formatPay } from "@/jobs/listingTrust";
import { shortPay } from "@/jobs/shortPay";

describe("moneyChanged", () => {
  it.each([
    "$24.50–$30.00 an hour",
    "$49,920 a year",
    "$49,920–$61,275 a year",
    "$62,353.20–$62,400.00 a year",
    "Up to $45,000 a year",
    "$3,375. - $4,093. (employer’s wording)",
    "18.03/hr - $21/hr",
    "Starting $43.034/Hourly",
    "20.02 to 22.82 USD Annually (employer’s wording)",
    "51,870 - 77,805 USD a year (posted as “per hour”)",
    "Salary Range: $4,500 per 3 credit hour course (employer’s wording)",
    "Step 1 MA - $55,550 through Step 8 MA - $59,750",
  ])("reads %s the same however it is shown", (pay) => {
    expect(moneyChanged(pay, shortPay(pay))).toBe(false);
    expect(moneyChanged(shortPay(pay), pay)).toBe(false);
  });

  it.each([
    ["$24.50–30/hr", "$24.50 to $30 per hour"],
    ["Up to $25,000", "$25K maximum"],
    ["$1 million", "$1,000,000"],
    ["$311.3 million", "$311,250,000"],
    ["$20/hr", "$20/hr plus a $500 bonus"],
    ["$20/hr", "In the posting"],
    ["Based on experience", "In the posting"],
  ])("does not call %s to %s a change", (was, now) => {
    expect(moneyChanged(was, now)).toBe(false);
  });

  it.each([
    ["$24/hr", "$24.50/hr"],
    ["$20/hr", "$20–25/hr"],
    ["$20–25/hr", "$20–26/hr"],
    ["$1 million", "$1.4 million"],
    ["$49.9K/yr", "$50.1K/yr"],
    ["$200/day", "$200/wk"],
    ["Up to $30/hr", "From $30/hr"],
    ["$50,000", "Up to $50,000"],
    ["Up to $20/hr", "$20/hr"],
    ["$20/hr plus $2 nights", "$20/hr plus $3 nights"],
    ["In the posting", "$20/hr"],
  ])("calls %s to %s a change", (was, now) => {
    expect(moneyChanged(was, now)).toBe(true);
  });

  it("tells neighboring figures apart in the words the site writes", () => {
    const pay = (min: number) =>
      formatPay({ min, max: null, period: "year", currency: "USD" });
    expect(moneyChanged(compactPay(pay(52_000)), pay(53_000))).toBe(true);
    expect(moneyChanged(formatDollars(1_200_000), "$1,300,000")).toBe(true);
  });
});
