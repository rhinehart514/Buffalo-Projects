import type { FrameEmployer } from "./link";
import { FRAME_LISTS, type FrameList } from "./listing";

/**
 * How many employers no list shows us, from how much the lists overlap
 * (capture-recapture, the way a census checks its own count). Benefit-plan
 * filings and payroll loans were made for different reasons, so the share of
 * one found on the other says how much of the whole each one catches.
 *
 * It leans two ways. Large employers are on every list, which makes the
 * estimate low. One employer filed under a legal name and mapped under a trade
 * name can stay two records, which makes the overlap look small and the
 * estimate high. Loans are from 2020 and 2021, so some of those firms closed.
 */
export interface PayrollEstimate {
  onFilings: number;
  onLoans: number;
  onBoth: number;
  /** Employers with people on payroll, on a list or not. */
  estimated: number;
  /** Of those, how many the frame holds. */
  listed: number;
  share: number;
}

const on = (employer: FrameEmployer, list: FrameList) =>
  (employer.lists[list] ?? 0) > 0;

/** Chapman's form of the two-list estimate, sound when the overlap is small. */
export function twoListTotal(
  first: number,
  second: number,
  both: number,
): number {
  return Math.round(((first + 1) * (second + 1)) / (both + 1) - 1);
}

export function estimatePayrollEmployers(
  employers: readonly FrameEmployer[],
): PayrollEstimate | null {
  const filings = employers.filter((employer) => on(employer, "filings"));
  const onLoans = employers.filter((employer) => on(employer, "loans")).length;
  const onBoth = filings.filter((employer) => on(employer, "loans")).length;
  if (onBoth === 0) {
    return null;
  }
  const estimated = twoListTotal(filings.length, onLoans, onBoth);
  const seen = filings.length + onLoans - onBoth;
  // The map and licenses hold some of the rest, at the rate they hold filers.
  const mapped =
    filings.filter(
      (employer) => on(employer, "map") || on(employer, "licenses"),
    ).length / filings.length;
  const listed = Math.round(seen + Math.max(0, estimated - seen) * mapped);
  return {
    onFilings: filings.length,
    onLoans,
    onBoth,
    estimated,
    listed: Math.min(listed, estimated),
    share: Math.min(1, listed / estimated),
  };
}

/** The share of each list's employers that some other list also has. */
export function catchRates(
  employers: readonly FrameEmployer[],
): Record<FrameList, { employers: number; alsoElsewhere: number }> {
  const rate = (list: FrameList) => {
    const own = employers.filter((employer) => on(employer, list));
    return {
      employers: own.length,
      alsoElsewhere: own.filter((employer) =>
        FRAME_LISTS.some((other) => other !== list && on(employer, other)),
      ).length,
    };
  };
  return {
    map: rate("map"),
    filings: rate("filings"),
    loans: rate("loans"),
    licenses: rate("licenses"),
  };
}
