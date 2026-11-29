// Deterministic blocking and token overlap that proposes records which might
// be duplicates across sources. It only proposes; a judge decides.

const BASE_STOPWORDS = [
  "a",
  "an",
  "and",
  "at",
  "by",
  "for",
  "from",
  "in",
  "of",
  "on",
  "or",
  "the",
  "to",
  "with",
];

const BASE_STOPWORD_SET: ReadonlySet<string> = new Set(BASE_STOPWORDS);

export function tokenSet(
  text: string,
  stopwords: readonly string[] = [],
): Set<string> {
  const skip =
    stopwords.length === 0
      ? BASE_STOPWORD_SET
      : new Set([...BASE_STOPWORDS, ...stopwords]);
  return new Set(
    text
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((token) => token.length > 1 && !skip.has(token)),
  );
}

/** Shared tokens over the smaller set, so a short title inside a long one scores high. */
export function overlapCoefficient(
  left: ReadonlySet<string>,
  right: ReadonlySet<string>,
): { shared: number; score: number } {
  let shared = 0;
  for (const token of left) {
    if (right.has(token)) {
      shared += 1;
    }
  }
  const smaller = Math.min(left.size, right.size);
  return { shared, score: smaller === 0 ? 0 : shared / smaller };
}

export interface CandidatePair<T> {
  left: T;
  right: T;
  score: number;
  shared: number;
}

export interface CandidatePairOptions<T> {
  /** Only items with the same block key are compared; null skips the item. */
  block: (item: T) => string | null;
  /** Items from the same source are never paired with each other. */
  source: (item: T) => string;
  tokens: (item: T) => ReadonlySet<string>;
  minScore: number;
  minShared: number;
  /** Extra deterministic veto, e.g. start times that disagree. */
  compatible?: (left: T, right: T) => boolean;
}

export function candidatePairs<T>(
  items: readonly T[],
  options: CandidatePairOptions<T>,
): CandidatePair<T>[] {
  const blocks = new Map<string, T[]>();
  for (const item of items) {
    const key = options.block(item);
    if (key === null) {
      continue;
    }
    const block = blocks.get(key);
    if (block) {
      block.push(item);
    } else {
      blocks.set(key, [item]);
    }
  }
  const pairs: CandidatePair<T>[] = [];
  for (const block of blocks.values()) {
    const tokens = block.map(options.tokens);
    for (let i = 0; i < block.length; i += 1) {
      for (let j = i + 1; j < block.length; j += 1) {
        const left = block[i]!;
        const right = block[j]!;
        if (options.source(left) === options.source(right)) {
          continue;
        }
        const { shared, score } = overlapCoefficient(tokens[i]!, tokens[j]!);
        if (
          shared >= options.minShared &&
          score >= options.minScore &&
          (options.compatible?.(left, right) ?? true)
        ) {
          pairs.push({ left, right, score, shared });
        }
      }
    }
  }
  return pairs.sort((a, b) => b.score - a.score);
}
