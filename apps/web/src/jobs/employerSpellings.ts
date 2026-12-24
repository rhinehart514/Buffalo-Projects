import { employerNameKey } from "@/publicData/employerNames";

/**
 * One name per employer: where sources spell the same employer two ways
 * ("Aspire of WNY", "Aspire of Western New York"), every job takes the
 * spelling most of its openings use, ties to the shorter then the first in
 * order. Only `employer` changes; the source's own name stays as published.
 */
export function mergeEmployerSpellings<T extends { employer: string | null }>(
  jobs: readonly T[],
): T[] {
  const spellings = new Map<string, Map<string, number>>();
  for (const { employer } of jobs) {
    if (!employer) {
      continue;
    }
    const key = employerNameKey(employer);
    const counts = spellings.get(key) ?? new Map<string, number>();
    counts.set(employer, (counts.get(employer) ?? 0) + 1);
    spellings.set(key, counts);
  }
  const chosen = new Map<string, string>();
  for (const [key, counts] of spellings) {
    if (counts.size < 2) {
      continue;
    }
    const [name] = [...counts.entries()].sort(
      ([a, countA], [b, countB]) =>
        countB - countA || a.length - b.length || a.localeCompare(b),
    )[0]!;
    chosen.set(key, name);
  }
  if (chosen.size === 0) {
    return [...jobs];
  }
  return jobs.map((job) => {
    const name = job.employer
      ? chosen.get(employerNameKey(job.employer))
      : undefined;
    return name && name !== job.employer ? { ...job, employer: name } : job;
  });
}
