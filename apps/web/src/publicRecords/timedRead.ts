/**
 * A read that remembers when it was made. `cachedRead.ts` keeps answers for
 * `seconds`; tests and scripts read straight through.
 */
export type TimedRead = <T>(
  key: readonly string[],
  seconds: number,
  load: () => Promise<T>,
) => Promise<{ value: T; checkedAt: string }>;

export const uncachedRead: TimedRead = async (_key, _seconds, load) => ({
  value: await load(),
  checkedAt: new Date().toISOString(),
});
