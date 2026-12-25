export const MINUTE_MS = 60_000;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;

/** Whole or part days from one instant to another; negative when `to` is earlier. */
export function daysBetween(
  from: string | number,
  to: string | number,
): number {
  return (new Date(to).getTime() - new Date(from).getTime()) / DAY_MS;
}
