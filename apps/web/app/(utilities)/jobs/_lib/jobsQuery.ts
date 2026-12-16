import { readMinimumPay } from "@/map/publicSearch";
import type { BuffaloNowJob } from "@/queries/buffaloNow";
import { JOB_FACETS } from "@/queries/jobFacets";

/**
 * What a search typed on /jobs asks for, read by fixed rules (no model):
 * a job type ("full time", "part-time", "internship"), the least pay
 * ("$25/hr", "$50k") and the words left, each of which must appear in the
 * title, employer, place or role. "full time $25/hr" is full-time jobs whose
 * posting states pay of at least $25 an hour, or the same a year.
 */
export interface JobsQuery {
  readonly words: readonly string[];
  readonly kind: JobKind | null;
  /** The least yearly pay asked for; an hour counts as 2,080 a year. */
  readonly minimumAnnualPay: number | null;
}

type JobKind = "full-time" | "part-time" | "internships";

const KINDS: readonly (readonly [JobKind, RegExp])[] = [
  ["full-time", /\bfull[\s-]?time\b/giu],
  ["part-time", /\bpart[\s-]?time\b/giu],
  ["internships", /\binternships?\b|\binterns?\b/giu],
];

/** Words that only join a type or pay to the search ("at least", "paying"). */
const JOINING = new Set([
  "at",
  "least",
  "over",
  "above",
  "min",
  "minimum",
  "pay",
  "pays",
  "paying",
  "or",
  "more",
  "+",
  "with",
  "job",
  "jobs",
]);

export function readJobsQuery(query: string): JobsQuery {
  let rest = query.toLocaleLowerCase();
  const pay = readMinimumPay(rest);
  if (pay) {
    rest = rest.replace(pay.words.toLocaleLowerCase(), " ");
  }
  let kind: JobKind | null = null;
  for (const [key, pattern] of KINDS) {
    if (kind === null && pattern.test(rest)) {
      kind = key;
      rest = rest.replace(pattern, " ");
    }
    pattern.lastIndex = 0;
  }
  const structured = pay !== null || kind !== null;
  const words = rest
    .split(/\s+/u)
    .filter(Boolean)
    .filter((word) => !(structured && JOINING.has(word)));
  return { words, kind, minimumAnnualPay: pay?.annual ?? null };
}

/**
 * True when an opening is what the search asks for. Pay is compared only
 * where the posting states it: one that states none never passes a pay ask.
 */
export function matchesJobsQuery(
  job: BuffaloNowJob,
  { words, kind, minimumAnnualPay }: JobsQuery,
): boolean {
  if (kind !== null && !JOB_FACETS[kind].matches(job)) {
    return false;
  }
  if (
    minimumAnnualPay !== null &&
    !(job.annualMinimumPay != null && job.annualMinimumPay >= minimumAnnualPay)
  ) {
    return false;
  }
  if (!words.length) {
    return true;
  }
  const text =
    `${job.title} ${job.employer} ${job.city ?? ""} ${job.location ?? ""} ${job.occupation?.title ?? ""}`.toLocaleLowerCase();
  return words.every((word) => text.includes(word));
}
