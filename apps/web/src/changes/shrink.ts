/**
 * The most a list may lose between two reads before the read is doubted
 * rather than believed. A list shorter than `minimum` is not judged: a few
 * ordinary departures are a large share of it.
 */
export interface ShrinkLimit {
  /** Largest share of the earlier list one read may lose. */
  readonly share: number;
  readonly minimum: number;
}

export function shrankPast(
  before: number,
  after: number,
  { share, minimum }: ShrinkLimit,
): boolean {
  return before >= minimum && before - after > before * share;
}
