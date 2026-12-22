function words(value: string): string[] {
  return value
    .toLocaleLowerCase("en-US")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/**
 * Every query word must start a word in the fields, so "ai" finds "AI Night"
 * but not "Trailblazers" or "retail".
 */
export function matchesWords(
  fields: readonly (string | null | undefined)[],
  query: string,
): boolean {
  const haystack = fields.flatMap((field) => (field ? words(field) : []));
  return words(query).every((word) =>
    haystack.some(
      (candidate) => candidate.startsWith(word) || candidate === singular(word),
    ),
  );
}

/** "hackathons" finds "Hackathon"; short words and "business" stay whole. */
function singular(word: string): string {
  return word.length > 4 && word.endsWith("s") && !word.endsWith("ss")
    ? word.slice(0, -1)
    : word;
}

/** Words that carry no subject, so requiring one only empties a search. */
const FILLER = new Set(
  "a about all an and any are at be by can do find for from get give i in is list looking me my near of on or show some that the there to want what when where which who with work working".split(
    " ",
  ),
);

/** At most this many words are tried apart; a longer query is prose. */
const MAX_WORDS_APART = 8;

export interface ClosestWords {
  /** The words that do find something. */
  readonly kept: string;
  /** The words left out to get there. */
  readonly dropped: string;
  readonly matching: number;
}

/**
 * When a search that needs every word finds nothing: the most words that
 * still find something, without filler first, then without any one word, then
 * each word alone. Between equals the rarer words win, since they say more.
 * Null when no word finds anything.
 */
export async function closestWords(
  query: string,
  count: (text: string) => number | Promise<number>,
): Promise<ClosestWords | null> {
  const typed = [...new Set(words(query))];
  const content = typed
    .filter((word) => !FILLER.has(word))
    .slice(0, MAX_WORDS_APART);
  const tiers = [
    content.length && content.length < typed.length ? [content] : [],
    content.length > 2
      ? content.map((left) => content.filter((word) => word !== left))
      : [],
    content.length > 1 ? content.map((word) => [word]) : [],
  ];
  for (const tier of tiers) {
    const counted = await Promise.all(
      tier.map(async (kept) => ({
        kept,
        matching: await count(kept.join(" ")),
      })),
    );
    const [best] = counted
      .filter(({ matching }) => matching > 0)
      .sort((a, b) => a.matching - b.matching);
    if (best) {
      return {
        kept: best.kept.join(" "),
        dropped: content.filter((word) => !best.kept.includes(word)).join(" "),
        matching: best.matching,
      };
    }
  }
  return null;
}
