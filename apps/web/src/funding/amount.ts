import type { FundingProgram } from "./contracts";
import { dollarsIn, MONEY } from "./display";
import type { AwardRange } from "./need";
import { statedAward } from "./route";

/** "$500 to $25,000", "$50,000 up to $250,000", "$500 and $25,000". */
const FROM_TO = new RegExp(
  String.raw`(${MONEY})\s*(?:up to|to|and|-|–)\s*(${MONEY})`,
  "iu",
);
/** What it gives above its stated amounts has no amount: "and regular loans". */
const AND_LARGER = /\b(?:regular|larger) loans\b/iu;

/**
 * What a program's own award quote says it gives, smallest to largest. Null
 * when the quote names no amount. Read from the organizer's words, never
 * estimated.
 */
export function awardRange(program: FundingProgram): AwardRange | null {
  const quote = program.facts.find(({ field }) => field === "award")?.quote;
  if (!quote) {
    return null;
  }
  const andLarger = AND_LARGER.test(quote);
  const range = FROM_TO.exec(quote);
  if (range?.[1] && range[2]) {
    const ends = [dollarsIn(range[1]), dollarsIn(range[2])];
    return { least: Math.min(...ends), most: Math.max(...ends), andLarger };
  }
  const stated = statedAward(program);
  return stated && { least: 0, most: stated.amount, andLarger };
}

/** The award comes with a share, a match or a finish: worth saying beside it. */
const HAS_A_CATCH = /%|\bthird\b|\bhalf\b|\bmatch|\bcompletion\b|\bmust\b/iu;

/** The award in our restatement, when the amount alone would leave something out. */
export function awardCatch(program: FundingProgram): string | null {
  const award = program.facts.find(({ field }) => field === "award")?.text;
  return award && HAS_A_CATCH.test(award) ? award : null;
}
