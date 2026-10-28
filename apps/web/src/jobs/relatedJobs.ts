/**
 * Other openings to link from a job page. Taking the next few in a fixed
 * order, wrapping at the end, gives every opening the same number of links
 * from its neighbours, so crawlers can reach each one from another job page
 * instead of only from the sitemap.
 */
export function nextInRing<T>(
  items: readonly T[],
  keyOf: (item: T) => string,
  currentKey: string,
  count: number,
): T[] {
  const unique = [
    ...new Map(items.map((item) => [keyOf(item), item])).entries(),
  ].sort(([left], [right]) => left.localeCompare(right));
  const start = unique.findIndex(([key]) => key === currentKey);
  const others = unique.filter(([key]) => key !== currentKey);
  if (others.length === 0) {
    return [];
  }
  // Without the current item in the list, start where it would sort.
  const from =
    start >= 0
      ? start
      : unique.findIndex(([key]) => key.localeCompare(currentKey) > 0);
  const offset = from < 0 ? 0 : from;
  const rotated = [...others.slice(offset), ...others.slice(0, offset)];
  return rotated.slice(0, count).map(([, item]) => item);
}
