import { z } from "zod";

import { DAY_MS } from "@/time/duration";

/**
 * When a record first appeared in a committed snapshot, and when it left.
 * Timestamps are snapshot `generatedAt` values, never wall-clock time, so
 * replaying the same snapshots always produces the same ledger.
 */
const FirstSeenEntrySchema = z.object({
  firstSeenAt: z.iso.datetime(),
  removedAt: z.iso.datetime().nullable(),
  /**
   * Events only: what the record stated when it left because its date had
   * passed. Such an entry is history and is never forgotten, and its page
   * keeps answering with these facts. `venue` and `sourceUrl` are absent on
   * entries folded before they were kept.
   */
  ended: z
    .object({
      host: z.string(),
      name: z.string(),
      venue: z.string().optional(),
      sourceUrl: z.string().optional(),
    })
    .optional(),
});

const FirstSeenEntriesSchema = z.record(z.string(), FirstSeenEntrySchema);

/**
 * Published jobs whose last liveness checks said the posting is dead, keyed
 * like `jobs`. A job leaves the snapshot on its second consecutive strike.
 */
const LivenessStrikesSchema = z.record(
  z.string(),
  z.object({
    strikes: z.number().int().positive(),
    lastStrikeAt: z.iso.datetime(),
    evidence: z.string(),
  }),
);

export const FirstSeenLedgerSchema = z.object({
  /** The newest snapshot `generatedAt` folded into the ledger. */
  updatedAt: z.iso.datetime(),
  jobs: FirstSeenEntriesSchema,
  events: FirstSeenEntriesSchema,
  // A ledger replayed from snapshot history has no strikes to replay.
  liveness: LivenessStrikesSchema.default({}),
});

export type FirstSeenEntry = z.infer<typeof FirstSeenEntrySchema>;
export type FirstSeenEntries = z.infer<typeof FirstSeenEntriesSchema>;
export type FirstSeenLedger = z.infer<typeof FirstSeenLedgerSchema>;
export type LivenessStrikes = z.infer<typeof LivenessStrikesSchema>;

export interface LedgerStep {
  added: readonly string[];
  removed: readonly string[];
  /** Records whose key changed while they stayed the same record. */
  rekeyed: ReadonlyArray<{ from: string; to: string }>;
}

/** Removed records are remembered this long so a return reads as a reopening. */
export const REMOVED_RETENTION_DAYS = 90;

/**
 * Folds one snapshot diff into the ledger. Idempotent: applying the same step
 * twice leaves the ledger unchanged. Removed entries are forgotten after
 * REMOVED_RETENTION_DAYS unless `keep` says the entry is lasting history.
 */
export function advanceLedger(
  entries: FirstSeenEntries,
  step: LedgerStep,
  at: string,
  keep: (key: string, entry: FirstSeenEntry) => boolean = () => false,
): FirstSeenEntries {
  const next = new Map(Object.entries(entries));
  for (const { from, to } of step.rekeyed) {
    const entry = next.get(from);
    if (!entry || from === to) {
      continue;
    }
    // The record is present under `to` now. When the ledger already knew
    // that key too, the record keeps the earlier of the two dates: a fold
    // never moves a first-seen date later.
    const known = next.get(to);
    next.delete(from);
    next.set(
      to,
      known
        ? {
            firstSeenAt: earlier(known.firstSeenAt, entry.firstSeenAt),
            removedAt: null,
          }
        : entry,
    );
  }
  for (const key of step.added) {
    const entry = next.get(key);
    next.set(
      key,
      entry
        ? { firstSeenAt: entry.firstSeenAt, removedAt: null }
        : { firstSeenAt: at, removedAt: null },
    );
  }
  for (const key of step.removed) {
    const entry = next.get(key);
    if (entry && entry.removedAt === null) {
      next.set(key, { ...entry, removedAt: at });
    }
  }
  const forgetBefore = Date.parse(at) - REMOVED_RETENTION_DAYS * DAY_MS;
  return Object.fromEntries(
    [...next]
      .filter(
        ([key, entry]) =>
          entry.removedAt === null ||
          Date.parse(entry.removedAt) >= forgetBefore ||
          keep(key, entry),
      )
      .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0)),
  );
}

/** The earlier of two dates, so a fold never moves a first-seen date later. */
export function earlier(left: string, right: string): string {
  return Date.parse(right) < Date.parse(left) ? right : left;
}

/** Above this share of moved first-seen dates, a fold is refused. */
export const MAX_MOVED_FIRST_SEEN_SHARE = 0.05;

export interface FirstSeenMoves {
  /** Keys in both ledgers. */
  compared: number;
  /** Keys in both ledgers whose first-seen date differs. */
  moved: Array<{ key: string; before: string; after: string }>;
  /** Of `moved`, how many moved later, which a correct fold never does. */
  later: number;
}

export function firstSeenMoves(
  before: FirstSeenEntries,
  after: FirstSeenEntries,
): FirstSeenMoves {
  const moved: FirstSeenMoves["moved"] = [];
  let compared = 0;
  for (const [key, entry] of Object.entries(after)) {
    const previous = before[key];
    if (!previous) {
      continue;
    }
    compared += 1;
    if (previous.firstSeenAt !== entry.firstSeenAt) {
      moved.push({
        key,
        before: previous.firstSeenAt,
        after: entry.firstSeenAt,
      });
    }
  }
  const later = moved.filter(
    (move) => Date.parse(move.after) > Date.parse(move.before),
  ).length;
  return { compared, moved, later };
}

/**
 * Refuses a fold that rewrote the dates the ledger already held: one that
 * moves more than `maxShare` of them, or moves any later. A correct fold only
 * adds keys, marks removals and carries a date to a record's new key, so a
 * mass move means the ledger was reset or replaced, and publishing it would
 * relabel old postings as new.
 */
export function assertFirstSeenStable(
  before: Pick<FirstSeenLedger, "jobs" | "events">,
  after: Pick<FirstSeenLedger, "jobs" | "events">,
  maxShare: number = MAX_MOVED_FIRST_SEEN_SHARE,
): void {
  const problems = (["jobs", "events"] as const).flatMap((section) => {
    const moves = firstSeenMoves(before[section], after[section]);
    const share =
      moves.compared === 0 ? 0 : moves.moved.length / moves.compared;
    if (share <= maxShare && moves.later === 0) {
      return [];
    }
    const examples = moves.moved
      .slice(0, 3)
      .map((move) => `${move.key}: ${move.before} -> ${move.after}`)
      .join("; ");
    return [
      `${section}: ${moves.moved.length} of ${moves.compared} first-seen dates moved (${(share * 100).toFixed(1)}%, limit ${(maxShare * 100).toFixed(0)}%), ${moves.later} of them later. e.g. ${examples}`,
    ];
  });
  if (problems.length > 0) {
    throw new Error(
      `Refusing to write the first-seen ledger: this fold rewrites dates it already held.\n${problems.join("\n")}\nCheck that the ledger loaded is the published one (the store version in storage mode). Rerun with --accept-ledger-moves only after a person has reviewed the moves.`,
    );
  }
}

export function removedKeys(entries: FirstSeenEntries): Set<string> {
  return new Set(
    Object.entries(entries)
      .filter(([, entry]) => entry.removedAt !== null)
      .map(([key]) => key),
  );
}

/** Keys still present whose first appearance is at or after `since`. */
export function firstSeenSince(
  entries: FirstSeenEntries,
  since: string,
): Map<string, string> {
  const threshold = Date.parse(since);
  return new Map(
    Object.entries(entries)
      .filter(
        ([, entry]) =>
          entry.removedAt === null &&
          Date.parse(entry.firstSeenAt) >= threshold,
      )
      .map(([key, entry]) => [key, entry.firstSeenAt]),
  );
}
