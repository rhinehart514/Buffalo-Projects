/**
 * The weekly accuracy sample: a stratified draw from the published snapshot
 * that anyone can reproduce from the ISO week alone.
 *
 * Each source is a stratum. A source with fewer than 40 listings gives one
 * job, a larger one gives two, and a board that lists many employers (the
 * 43North board) gives seven, one per employer. No employer gives more than
 * three. This is the rule the 2026-10-16 manual baseline used.
 */
import { DAY_MS } from "@/time/duration";

export interface SampleCandidate {
  id: string | null;
  sourceId: string;
  employer: string | null;
}

/** "2026-W42": the ISO 8601 week (weeks start Monday; week 1 holds a Thursday). */
export function isoWeek(date: Date): string {
  const day = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  const weekday = day.getUTCDay() || 7;
  day.setUTCDate(day.getUTCDate() + 4 - weekday);
  const yearStart = Date.UTC(day.getUTCFullYear(), 0, 1);
  const week = Math.ceil((day.getTime() - yearStart) / DAY_MS / 7 + 1 / 7);
  return `${day.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

/** FNV-1a, so a seed string becomes a 32-bit state. */
function hashSeed(seed: string): number {
  let hash = 0x811c9dc5;
  for (const char of seed) {
    hash ^= char.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

/** mulberry32: small, fast, and identical on every platform. */
export function seededRandom(seed: string): () => number {
  let state = hashSeed(seed);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    const held = copy[index]!;
    copy[index] = copy[swap]!;
    copy[swap] = held;
  }
  return copy;
}

export const SAMPLE_RULE =
  "One job per source under 40 listings, two per larger source, seven (one per employer) from a board listing over 20 employers; at most three per employer.";

const LARGE_SOURCE = 40;
const BOARD_EMPLOYERS = 20;
const BOARD_QUOTA = 7;
const EMPLOYER_CAP = 3;

interface Stratum<T> {
  sourceId: string;
  jobs: T[];
  quota: number;
  onePerEmployer: boolean;
}

function strata<T extends SampleCandidate>(jobs: readonly T[]): Stratum<T>[] {
  const bySource = new Map<string, T[]>();
  for (const job of jobs) {
    const list = bySource.get(job.sourceId) ?? [];
    list.push(job);
    bySource.set(job.sourceId, list);
  }
  return [...bySource]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([sourceId, list]) => {
      const employers = new Set(list.map((job) => job.employer)).size;
      const board = employers > BOARD_EMPLOYERS;
      return {
        sourceId,
        // Input order must not change the draw.
        jobs: [...list].sort((left, right) =>
          (left.id ?? "").localeCompare(right.id ?? ""),
        ),
        quota: board ? BOARD_QUOTA : list.length < LARGE_SOURCE ? 1 : 2,
        onePerEmployer: board,
      };
    });
}

/** The same jobs for the same seed and snapshot, in stratum order. */
export function stratifiedSample<T extends SampleCandidate>(
  jobs: readonly T[],
  seed: string,
): T[] {
  const random = seededRandom(seed);
  const perEmployer = new Map<string, number>();
  const sample: T[] = [];
  for (const stratum of strata(jobs)) {
    let taken = 0;
    for (const job of shuffled(stratum.jobs, random)) {
      if (taken >= stratum.quota) {
        break;
      }
      const employer = job.employer ?? "";
      const count = perEmployer.get(employer) ?? 0;
      if (count >= EMPLOYER_CAP || (stratum.onePerEmployer && count >= 1)) {
        continue;
      }
      sample.push(job);
      perEmployer.set(employer, count + 1);
      taken += 1;
    }
  }
  return sample;
}

/**
 * A spot check, not the weekly sample: up to `count` jobs from each named
 * source, drawn with the same seeded shuffle.
 */
export function sourceSample<T extends SampleCandidate>(
  jobs: readonly T[],
  sourceIds: readonly string[],
  count: number,
  seed: string,
): T[] {
  const random = seededRandom(seed);
  return strata(jobs)
    .filter((stratum) => sourceIds.includes(stratum.sourceId))
    .flatMap((stratum) => shuffled(stratum.jobs, random).slice(0, count));
}
