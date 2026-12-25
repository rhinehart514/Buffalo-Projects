/** The middle value, or halfway between the middle two; null of nothing. */
export function median(values: readonly number[]): number | null {
  const sorted = [...values].sort((left, right) => left - right);
  const upper = sorted[Math.floor(sorted.length / 2)];
  if (upper === undefined) {
    return null;
  }
  return sorted.length % 2
    ? upper
    : ((sorted[sorted.length / 2 - 1] ?? upper) + upper) / 2;
}
