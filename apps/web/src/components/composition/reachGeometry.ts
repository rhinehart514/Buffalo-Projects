/**
 * Where an amount sits on a ladder that runs from $10,000 to $2,000,000. The
 * scale is logarithmic because the rungs are: each is several times the last,
 * and a linear scale would flatten all but the top one.
 */
const FLOOR = 10_000;
const CEILING = 2_000_000;

/** A share of the ladder's width, from 0.04 to 1. */
export function reachShare(amountUsd: number): number {
  const clamped = Math.min(CEILING, Math.max(FLOOR, amountUsd));
  const share =
    (Math.log10(clamped) - Math.log10(FLOOR)) /
    (Math.log10(CEILING) - Math.log10(FLOOR));
  return Math.max(0.04, Math.round(share * 1000) / 1000);
}
