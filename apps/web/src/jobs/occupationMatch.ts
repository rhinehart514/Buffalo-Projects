import { z } from "zod";

import { ONET_SOC_CODE } from "./occupations";
import onetJson from "./onetOccupations.json";

/**
 * Proposes O*NET-SOC occupations for a job title by matching it against the
 * 58,000 job titles O*NET lists for its 1,016 occupations. Deterministic and
 * offline: Jev later picks among the proposals, so this step only has to put
 * the right occupation in the top few, not decide.
 *
 * A match is the IDF-weighted Dice overlap of the two titles' words, so a
 * rare shared word ("anesthetist") counts for more than a common one
 * ("specialist"). Words O*NET never uses (employer names, places) are
 * ignored. Each title segment ("Academic Scholar - Renal Pathologist") is
 * also matched on its own, discounted by the share of the title it carries,
 * because postings often put the occupation after a program or department.
 */

const OnetOccupationsSchema = z.object({
  occupations: z.array(
    z.object({
      code: z.string().regex(ONET_SOC_CODE),
      title: z.string().min(1),
      summary: z.string(),
      titles: z.array(z.string()),
    }),
  ),
});

export const MAX_OCCUPATION_CANDIDATES = 8;
/** Below this a match shares only incidental words with the title. */
export const MIN_MATCH_SCORE = 0.3;
const SEGMENT_DISCOUNT = 0.9;

const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "at",
  "by",
  "for",
  "in",
  "of",
  "on",
  "or",
  "the",
  "to",
  "with",
]);

/** Levels and scheduling words that never distinguish an occupation. */
const NOISE_WORDS = new Set([
  "i",
  "ii",
  "iii",
  "iv",
  "v",
  "sr",
  "senior",
  "jr",
  "junior",
  "part",
  "full",
  "time",
  "shift",
  "1st",
  "2nd",
  "3rd",
  "hybrid",
  "remote",
  "onsite",
  "temporary",
  "temp",
  "seasonal",
  "per",
  "diem",
  "benefited",
  "posting",
]);

function stem(word: string): string {
  return word.length > 3 && word.endsWith("s") && !word.endsWith("ss")
    ? word.slice(0, -1)
    : word;
}

/** Lowercase content words, plural "s" removed, levels and schedules dropped. */
export function titleWords(text: string): string[] {
  const words =
    text
      .toLowerCase()
      .normalize("NFKD")
      .replace(/\p{M}/gu, "")
      .replace(/&/g, " and ")
      .match(/[a-z0-9][a-z0-9+#]*/g) ?? [];
  return words
    .filter(
      (word) =>
        !STOP_WORDS.has(word) && !NOISE_WORDS.has(word) && !/^\d+$/.test(word),
    )
    .map(stem);
}

/**
 * The strings a title is matched as: the whole title without parenthesized
 * asides first, then, when there are several, each segment between dashes,
 * commas, slashes, and colons.
 */
export function titleQueries(title: string): string[] {
  const bare = title.replace(/\([^)]*\)|\[[^\]]*\]/g, " ");
  const segments = bare
    .split(/\s[-–—|]\s|[–—|,;:/•]|\s-|-\s/)
    .map((segment) => segment.trim())
    .filter(Boolean);
  return segments.length > 1 ? [bare, ...segments] : [bare];
}

interface IndexedTitle {
  occupation: number;
  text: string;
  words: Set<string>;
  weight: number;
}

interface OccupationIndex {
  occupations: z.infer<typeof OnetOccupationsSchema>["occupations"];
  titles: IndexedTitle[];
  byWord: Map<string, number[]>;
  idf: Map<string, number>;
}

let index: OccupationIndex | null = null;

function occupationIndex(): OccupationIndex {
  if (index) {
    return index;
  }
  const { occupations } = OnetOccupationsSchema.parse(onetJson);
  const entries = occupations.flatMap((occupation, position) =>
    [occupation.title, ...occupation.titles].map((text) => ({
      occupation: position,
      text,
      words: new Set(titleWords(text)),
    })),
  );
  const documentFrequency = new Map<string, number>();
  for (const entry of entries) {
    for (const word of entry.words) {
      documentFrequency.set(word, (documentFrequency.get(word) ?? 0) + 1);
    }
  }
  const idf = new Map(
    [...documentFrequency].map(([word, count]) => [
      word,
      Math.log(1 + entries.length / count),
    ]),
  );
  const titles: IndexedTitle[] = [];
  const byWord = new Map<string, number[]>();
  for (const entry of entries) {
    if (entry.words.size === 0) {
      continue;
    }
    const position = titles.length;
    titles.push({
      ...entry,
      weight: [...entry.words].reduce((sum, word) => sum + idf.get(word)!, 0),
    });
    for (const word of entry.words) {
      const list = byWord.get(word) ?? [];
      list.push(position);
      byWord.set(word, list);
    }
  }
  index = { occupations, titles, byWord, idf };
  return index;
}

export interface OccupationCandidate {
  /** O*NET-SOC 2019 code, e.g. "15-1252.00". */
  code: string;
  title: string;
  /** The first sentence of O*NET's description. */
  summary: string;
  /** The O*NET job title the posting matched best. */
  matchedTitle: string;
  /** 0-1; 1 is an exact match of the words that count. */
  score: number;
}

/**
 * The best-matching occupations for a posting title, best first (ties by
 * code), at most `limit` and none below `MIN_MATCH_SCORE`.
 */
export function proposeOccupations(
  title: string,
  canonicalTitle: string | null = null,
  limit = MAX_OCCUPATION_CANDIDATES,
): OccupationCandidate[] {
  const { occupations, titles, byWord, idf } = occupationIndex();
  const known = (text: string) =>
    new Set(titleWords(text).filter((word) => idf.has(word)));
  const weigh = (words: Set<string>) =>
    [...words].reduce((sum, word) => sum + idf.get(word)!, 0);
  const [whole, ...segments] = titleQueries(title);
  const wholeWeight = weigh(known(whole!));
  // A segment counts in proportion to how much of the title it carries, so
  // "Tech 360" in "Lead Software Engineer - Tech 360" cannot outrank it.
  const queries = [
    { text: whole!, factor: 1 },
    ...(canonicalTitle ? [{ text: canonicalTitle, factor: 1 }] : []),
    ...segments.map((text) => ({
      text,
      factor:
        SEGMENT_DISCOUNT *
        (0.5 + (0.5 * weigh(known(text))) / Math.max(wholeWeight, 1e-9)),
    })),
  ];
  const best = new Map<number, { score: number; title: IndexedTitle }>();
  for (const query of queries) {
    const words = known(query.text);
    const queryWeight = weigh(words);
    if (queryWeight === 0) {
      continue;
    }
    const shared = new Map<number, number>();
    for (const word of words) {
      for (const position of byWord.get(word) ?? []) {
        shared.set(position, (shared.get(position) ?? 0) + idf.get(word)!);
      }
    }
    for (const [position, overlap] of shared) {
      const indexed = titles[position]!;
      const dice = (2 * overlap) / (queryWeight + indexed.weight);
      const score = Math.round(dice * Math.min(query.factor, 1) * 1e4) / 1e4;
      const current = best.get(indexed.occupation);
      if (!current || score > current.score) {
        best.set(indexed.occupation, { score, title: indexed });
      }
    }
  }
  return [...best]
    .filter(([, match]) => match.score >= MIN_MATCH_SCORE)
    .map(([position, match]) => {
      const occupation = occupations[position]!;
      return {
        code: occupation.code,
        title: occupation.title,
        summary: occupation.summary,
        matchedTitle: match.title.text,
        score: match.score,
      };
    })
    .sort((a, b) => b.score - a.score || a.code.localeCompare(b.code))
    .slice(0, limit);
}
