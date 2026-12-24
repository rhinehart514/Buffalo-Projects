import { samePayBasis, type JobsEdition } from "./jobsEdition";
import {
  LaborBenchmarksSchema,
  marketCoverage,
  type MarketCoverage,
} from "./marketCoverage";

import laborBenchmarks from "@/data/labor-benchmarks.json";
import type { Sector } from "@/jobs/schema";

/**
 * What changed between two monthly editions, split the only honest way: the
 * sources both editions read (a like-for-like change in openings) and the
 * sources one of them added or lost (a change in what we collect).
 */
interface SourceChange {
  key: string;
  before: number;
  after: number;
}

export interface EditionGrowth {
  previous: JobsEdition;
  /**
   * The share of the previous edition's openings that published pay. Null when
   * the two editions counted pay differently.
   */
  payShareBefore: number | null;
  /** Sources both editions read, largest now first. */
  matched: SourceChange[];
  matchedBefore: number;
  matchedAfter: number;
  /** Matched sources whose openings rose, held, or fell. */
  grew: number;
  held: number;
  fell: number;
  /** Sources this edition read and the previous one did not, largest first. */
  added: { key: string; count: number }[];
  addedOpenings: number;
  /** Sources the previous edition read and this one did not. */
  dropped: { key: string; count: number }[];
  droppedOpenings: number;
}

/**
 * Null when either edition lacks per-source counts or there is no earlier
 * edition. `editions` may be in any order.
 */
export function editionGrowth(
  edition: JobsEdition,
  editions: readonly JobsEdition[],
): EditionGrowth | null {
  let previous: JobsEdition | undefined;
  for (const entry of editions) {
    if (
      entry.edition < edition.edition &&
      (!previous || entry.edition.localeCompare(previous.edition) > 0)
    ) {
      previous = entry;
    }
  }
  if (!previous?.sources || !edition.sources) {
    return null;
  }
  const before = new Map(previous.sources.map((row) => [row.key, row.count]));
  const after = new Map(edition.sources.map((row) => [row.key, row.count]));
  const matched = edition.sources
    .filter((row) => before.has(row.key))
    .map((row) => ({
      key: row.key,
      before: before.get(row.key)!,
      after: row.count,
    }));
  const added = edition.sources.filter((row) => !before.has(row.key));
  const dropped = previous.sources.filter((row) => !after.has(row.key));
  const sum = (rows: readonly { count: number }[]) =>
    rows.reduce((total, row) => total + row.count, 0);
  return {
    previous,
    payShareBefore: samePayBasis(previous, edition)
      ? previous.pay.listed / previous.openings
      : null,
    matched,
    matchedBefore: matched.reduce((total, row) => total + row.before, 0),
    matchedAfter: matched.reduce((total, row) => total + row.after, 0),
    grew: matched.filter((row) => row.after > row.before).length,
    held: matched.filter((row) => row.after === row.before).length,
    fell: matched.filter((row) => row.after < row.before).length,
    added,
    addedOpenings: sum(added),
    dropped,
    droppedOpenings: sum(dropped),
  };
}

const BENCHMARKS = LaborBenchmarksSchema.parse(laborBenchmarks);

/**
 * An edition's openings against the openings BLS rates imply for the eight
 * WNY counties (`marketCoverage`). Every edition is read against the same
 * benchmark, so coverage across editions is comparable.
 */
export function editionCoverage(edition: JobsEdition): MarketCoverage {
  const postings: Partial<Record<Sector, number>> = {};
  for (const row of edition.sectors) {
    postings[row.key as Sector] = row.count;
  }
  return marketCoverage(BENCHMARKS, postings);
}

/** `after / before - 1`, or null when there was nothing before. */
export function change(before: number, after: number): number | null {
  return before > 0 ? after / before - 1 : null;
}
