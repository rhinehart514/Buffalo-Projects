import { WNY_PORTFOLIO_BOARD_PREFIX } from "./sourceRegistry";

/**
 * Until 2026-10-14 the 43North collector read Consider's estimated salary
 * ranges (isOriginal=false) as employer-posted pay. The fixed collector drops
 * them; this is the first snapshot it wrote. Earlier 43North pay carries no
 * isOriginal evidence, so it is not employer-posted pay unless a later
 * observation by the fixed collector read the same range for the posting.
 */
export const ESTIMATED_PAY_EXCLUDED_FROM = "2026-10-14T15:30:53.908Z";

/** Pay observed at `observedAt` from this source may be a Consider estimate. */
export function mayCarryEstimatedPay(
  sourceId: string,
  observedAt: string,
): boolean {
  return (
    sourceId.startsWith(WNY_PORTFOLIO_BOARD_PREFIX) &&
    Date.parse(observedAt) < Date.parse(ESTIMATED_PAY_EXCLUDED_FROM)
  );
}

interface PayRange {
  min: number | null;
  max: number | null;
  period: string;
  currency: string | null;
}

export function samePay(
  left: PayRange | null,
  right: PayRange | null,
): boolean {
  return (
    left !== null &&
    right !== null &&
    left.min === right.min &&
    left.max === right.max &&
    left.period === right.period &&
    left.currency === right.currency
  );
}
