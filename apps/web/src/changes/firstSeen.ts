import { z } from "zod";

/**
 * When a record first appeared in a committed snapshot, and when it left.
 * Timestamps are snapshot `generatedAt` values, never wall-clock time, so
 * replaying the same snapshots always produces the same ledger.
 */
const FirstSeenEntrySchema = z.object({
  firstSeenAt: z.iso.datetime(),
  removedAt: z.iso.datetime().nullable(),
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
const DAY_MS = 86_400_000;

/**
 * Folds one snapshot diff into the ledger. Idempotent: applying the same step
 * twice leaves the ledger unchanged.
 */
export function advanceLedger(
  entries: FirstSeenEntries,
  step: LedgerStep,
  at: string,
): FirstSeenEntries {
  const next = new Map(Object.entries(entries));
  for (const { from, to } of step.rekeyed) {
    const entry = next.get(from);
    if (entry && !next.has(to)) {
      next.delete(from);
      next.set(to, entry);
    }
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
        ([, entry]) =>
          entry.removedAt === null ||
          Date.parse(entry.removedAt) >= forgetBefore,
      )
      .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0)),
  );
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
