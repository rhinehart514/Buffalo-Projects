/**
 * Subsequence matching for type-ahead: every letter of the query appears in
 * the text in order, not necessarily side by side. Letters that start a word
 * or follow the previous match score higher, so "dsci" ranks "Data Scientist"
 * above "deep scientific". At most one run of letters may start inside a
 * word. Spaces in the query are ignored.
 */
export interface FuzzyMatch {
  /** Higher is better; only comparable across texts for the same query. */
  readonly score: number;
  /** Positions in the text the query's letters landed on, ascending. */
  readonly indices: readonly number[];
}

const MATCH = 1;
const WORD_START = 6;
const TEXT_START = 3;
const CONSECUTIVE = 4;
const GAP = 0.2;
const LEAD = 0.05;

function isWordStart(text: string, index: number): boolean {
  if (index === 0) {
    return true;
  }
  const before = text[index - 1] ?? "";
  const here = text[index] ?? "";
  if (!/[\p{L}\p{N}]/u.test(before)) {
    return true;
  }
  // camelCase and a digit run after letters both start a new word.
  return (
    (/\p{Ll}/u.test(before) && /\p{Lu}/u.test(here)) ||
    (/\p{L}/u.test(before) && /\p{N}/u.test(here))
  );
}

/** The best way the query's letters fall in the text, or null when they don't. */
export function fuzzyMatch(query: string, text: string): FuzzyMatch | null {
  const needle = query.replace(/\s+/gu, "").toLowerCase();
  if (needle.length === 0) {
    return { score: 0, indices: [] };
  }
  const hay = text.toLowerCase();
  const m = needle.length;
  const n = hay.length;
  if (m > n) {
    return null;
  }
  // Cheap reject before the full pass: the letters must appear in order.
  for (let i = 0, j = 0; i < m; i += 1, j += 1) {
    j = hay.indexOf(needle[i] ?? "", j);
    if (j === -1) {
      return null;
    }
  }

  const bonus = Array.from({ length: n }, (_, j) => {
    if (!isWordStart(text, j)) {
      return 0;
    }
    return WORD_START + (j === 0 ? TEXT_START : 0);
  });
  // best[i][j]: the highest score with query letter i on text position j.
  const best: Float64Array[] = [];
  const from: Int32Array[] = [];
  for (let i = 0; i < m; i += 1) {
    const row = new Float64Array(n).fill(Number.NEGATIVE_INFINITY);
    const back = new Int32Array(n).fill(-1);
    const letter = needle[i];
    const previous = best[i - 1];
    // The best earlier landing more than one place back, with its gap
    // penalty folded in so it extends in O(1) per position.
    let run = Number.NEGATIVE_INFINITY;
    let runAt = -1;
    for (let j = 0; j < n; j += 1) {
      if (previous && j >= 2) {
        const k = j - 2;
        const carried = (previous[k] ?? Number.NEGATIVE_INFINITY) + GAP * k;
        if (carried > run) {
          run = carried;
          runAt = k;
        }
      }
      if (hay[j] !== letter) {
        continue;
      }
      const own = MATCH + (bonus[j] ?? 0);
      if (!previous) {
        row[j] = own - LEAD * j;
        continue;
      }
      const adjacent =
        j >= 1 ? (previous[j - 1] ?? Number.NEGATIVE_INFINITY) : -Infinity;
      const viaAdjacent = adjacent + own + CONSECUTIVE;
      const viaGap = run - GAP * (j - 1) + own;
      if (viaAdjacent >= viaGap && adjacent > Number.NEGATIVE_INFINITY) {
        row[j] = viaAdjacent;
        back[j] = j - 1;
      } else if (runAt >= 0 && viaGap > Number.NEGATIVE_INFINITY) {
        row[j] = viaGap;
        back[j] = runAt;
      }
    }
    best.push(row);
    from.push(back);
  }

  const last = best[m - 1];
  if (!last) {
    return null;
  }
  let end = -1;
  let score = Number.NEGATIVE_INFINITY;
  for (let j = 0; j < n; j += 1) {
    const value = last[j] ?? Number.NEGATIVE_INFINITY;
    if (value > score) {
      score = value;
      end = j;
    }
  }
  if (end === -1) {
    return null;
  }
  const indices: number[] = [];
  for (let i = m - 1, j = end; i >= 0 && j >= 0; i -= 1) {
    indices.push(j);
    j = from[i]?.[j] ?? -1;
  }
  indices.reverse();
  // Letters scattered through the middles of words read as noise ("data an"
  // landing in "2nd SATURDAY @ Davis Hall"): allow one run that starts
  // mid-word, so "soft gineer" still finds "Software Engineer".
  let midWordRuns = 0;
  for (let k = 0; k < indices.length; k += 1) {
    const at = indices[k] ?? 0;
    const continues = k > 0 && indices[k - 1] === at - 1;
    if (!continues && (bonus[at] ?? 0) === 0) {
      midWordRuns += 1;
    }
  }
  if (midWordRuns > 1) {
    return null;
  }
  // A shorter text that holds the same letters is the closer match.
  return { score: score - n * 0.01, indices };
}
