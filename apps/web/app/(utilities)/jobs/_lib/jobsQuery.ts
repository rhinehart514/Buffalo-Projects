import { matchesWords } from "@/lib/wordMatch";
import type { BuffaloNowJob } from "@/queries/buffaloNow";
import { JOB_FACETS } from "@/queries/jobFacets";
import { readMinimumPay } from "@/search/publicSearch";

/**
 * What a search typed on /jobs asks for, read by fixed rules (no model):
 * a job type ("full time", "part-time", "internship"), the least pay
 * ("$25/hr", "$50k") and the words left, each of which must start a word in the
 * title, employer, place or role, with filler and punctuation dropped. "full time $25/hr" is full-time jobs whose
 * posting states pay of at least $25 an hour, or the same a year.
 */
export interface JobsQuery {
  readonly words: readonly string[];
  readonly kind: JobKind | null;
  /** Facets read from "no degree" and "remote". */
  readonly facets: readonly JobsFacet[];
  /** The least yearly pay asked for; an hour counts as 2,080 a year. */
  readonly minimumAnnualPay: number | null;
}

type JobKind = "full-time" | "part-time" | "internships";
type JobsFacet = "no-degree" | "remote";

const KINDS: readonly (readonly [JobKind, RegExp])[] = [
  ["full-time", /\bfull[\s-]?time\b/giu],
  ["part-time", /\bpart[\s-]?time\b/giu],
  ["internships", /\binternships?\b|\binterns?\b/giu],
];

/** Filler that never narrows a job search ("I'm looking for a warehouse job at least $20 near Tonawanda"). */
const FILLER = new Set([
  "i",
  "im",
  "am",
  "id",
  "ive",
  "we",
  "my",
  "need",
  "want",
  "find",
  "show",
  "get",
  "some",
  "job",
  "jobs",
  "near",
  "in",
  "at",
  "a",
  "an",
  "the",
  "looking",
  "for",
  "me",
  "with",
  "or",
  "and",
  "least",
  "over",
  "above",
  "min",
  "minimum",
  "pay",
  "pays",
  "paying",
  "more",
]);

/** Words read as a facet that already exists on /jobs. */
const FACET_PHRASES: readonly (readonly [JobsFacet, RegExp])[] = [
  ["no-degree", /\bno[\s-]+degrees?(?:\s+(?:required|needed))?\b/giu],
  ["remote", /\bremote\b/giu],
];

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
  const facets: JobsFacet[] = [];
  for (const [key, pattern] of FACET_PHRASES) {
    if (pattern.test(rest)) {
      facets.push(key);
      rest = rest.replace(pattern, " ");
    }
    pattern.lastIndex = 0;
  }
  const words = rest
    .replace(/['\u2019]/gu, "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .filter((word) => !FILLER.has(word));
  return { words, kind, facets, minimumAnnualPay: pay?.annual ?? null };
}

/**
 * True when an opening is what the search asks for. `fields` are what search
 * reads in it everywhere (`searchableFields`). Pay is compared only
 * where the posting states it: one that states none never passes a pay ask.
 */
export function matchesJobsQuery(
  job: BuffaloNowJob,
  { words, kind, facets, minimumAnnualPay }: JobsQuery,
  fields: readonly (string | null | undefined)[],
): boolean {
  if (kind !== null && !JOB_FACETS[kind].matches(job)) {
    return false;
  }
  if (facets.some((facet) => !JOB_FACETS[facet].matches(job))) {
    return false;
  }
  if (
    minimumAnnualPay !== null &&
    !(job.annualMinimumPay != null && job.annualMinimumPay >= minimumAnnualPay)
  ) {
    return false;
  }
  return words.length === 0 || saysEvery(words, fields);
}

const isShort = (word: string) => word.length <= 2;

/** Words match as they do in every search, except that one of two letters or fewer is a whole word ("it" is not "item"). */
function saysEvery(
  words: readonly string[],
  fields: readonly (string | null | undefined)[],
): boolean {
  // The typed words lost their apostrophes: "Lowe's" is one word in both.
  const text = fields.flatMap((field) =>
    field ? [field, field.replace(/['\u2019]/gu, "")] : [],
  );
  const whole = ` ${text
    .join(" ")
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")} `;
  return (
    words.filter(isShort).every((word) => whole.includes(` ${word} `)) &&
    matchesWords(text, words.filter((word) => !isShort(word)).join(" "))
  );
}
