import { describe, expect, it } from "vitest";

import { awardRange } from "./amount";
import { listOpenFunding } from "./catalog";
import { givesNeed, readNeed, splitByNeed } from "./need";

const programs = listOpenFunding("2026-12-26");
const range = (quote: string) =>
  awardRange({
    ...programs[0]!,
    facts: [{ field: "award", text: quote, quote }],
  });

describe("what a program's own words say it gives", () => {
  it.each([
    ["Grants up to $25,000.", 0, 25_000],
    ["Individual grants will not exceed $70,000.", 0, 70_000],
    ["term loans of $100,000 or less", 0, 100_000],
    ["40% of project costs with a maximum of $1 million", 0, 1_000_000],
    ["investments from $50,000 up to $250,000", 50_000, 250_000],
    ["Loans typically range from $75,000 to $200,000", 75_000, 200_000],
    ["small amounts of capital ($500-$20,000)", 500, 20_000],
    ["$100K, and a chance to receive $1 million in funding", 0, 100_000],
  ])("%s", (quote, least, most) => {
    expect(range(quote)).toEqual({ least, most, andLarger: false });
  });

  it("says nothing when the page names no amount", () => {
    expect(range("Financial resources to fuel expansion.")).toBeNull();
    expect(range("Up to 90% financing of a project.")).toBeNull();
  });

  it("doesn't rule out one that also makes larger loans", () => {
    const loans = range("microloans ($500 and $25,000); and regular loans");
    expect(givesNeed(loans, 10_000)).toBe("gives");
    expect(givesNeed(loans, 60_000)).toBe("unsaid");
    expect(givesNeed(loans, 100)).toBe("another");
  });

  it("puts every open program in one group, the closest limit first", () => {
    const split = splitByNeed(programs, 5_000, awardRange);
    expect(
      split.gives.length + split.another.length + split.unsaid.length,
    ).toBe(programs.length);
    const most = split.gives.map((program) => awardRange(program)!.most);
    expect(most).toEqual([...most].sort((left, right) => left - right));
    expect(split.unsaid.every((each) => awardRange(each) === null)).toBe(true);
  });
});

describe("an amount as people type it", () => {
  it.each([
    ["5000", 5_000],
    ["$5,000", 5_000],
    [" 5k ", 5_000],
    ["5 grand", 5_000],
    ["about $5,000", 5_000],
    ["5000 dollars", 5_000],
    ["5000.00", 5_000],
    ["$7.5k", 7_500],
    ["1.5 million", 1_500_000],
    ["2M", 2_000_000],
    ["10 000", 10_000],
    ["10 thousand dollars", 10_000],
  ])("%s", (typed, amount) => {
    expect(readNeed(typed)).toBe(amount);
  });
  it.each(["", "$", "0", "money", "-5", "5 to 10k", "99999999999"])(
    "doesn't guess at %j",
    (typed) => {
      expect(readNeed(typed)).toBeNull();
    },
  );
});
