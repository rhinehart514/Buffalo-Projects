import { randomUUID } from "node:crypto";

import type {
  Firestore,
  Transaction,
  WriteBatch,
} from "firebase-admin/firestore";
import { z } from "zod";

import { child, projectRef, RECORD_COLLECTIONS } from "./collectionsStore";

/*
 * A project's computed readings, kept beside its folded state so asking again
 * doesn't read twelve weeks of events again. One document per project:
 * `mark`, a random id every write that can change a reading replaces in its
 * own commit (`dropReadings`), and one entry per audience. Replacing the mark
 * drops both entries, so readings are only ever kept under the mark they were
 * read after.
 */

/**
 * Who the readings are for: the project's own people, private sources
 * included, or anyone else allowed to see it. Never read one for the other.
 */
export type ReadingsAudience = "own" | "shown";

const entrySchema = z.object({
  /** READINGS_VERSION in readings.ts. */
  version: z.number(),
  /** The Buffalo day it was read on. */
  day: z.string(),
  status: z.string(),
  /** Good from this instant to that one: either side, a dated event isn't there yet. */
  from: z.number(),
  until: z.number().nullable(),
  /** The clock it was read by. */
  asOf: z.number(),
  /** JSON, so a chart's numbers aren't each a stored, indexed field. */
  body: z.string(),
});
export type KeptEntry = z.infer<typeof entrySchema>;

export function readingsRef(db: Firestore, projectId: string) {
  return child(db, projectId, RECORD_COLLECTIONS.state, "readings");
}

/**
 * Drop a project's kept readings. Every write to its events, sources or
 * source facts calls this in the same transaction or batch.
 */
export function dropReadings(
  write: Transaction | WriteBatch,
  db: Firestore,
  projectId: string,
): void {
  const ref = readingsRef(db, projectId);
  const dropped = { mark: randomUUID() };
  // The two set() signatures don't unify, so each is called on its own type.
  if ("commit" in write) {
    write.set(ref, dropped);
  } else {
    write.set(ref, dropped);
  }
}

const markSchema = z.string().nullable().catch(null);

/**
 * The mark, and what is kept for this audience under it. Read the mark before
 * the events: a write that lands in between replaces it, and `keepReadings`
 * then keeps nothing.
 */
export async function keptReadings(
  db: Firestore,
  projectId: string,
  audience: ReadingsAudience,
): Promise<{ mark: string | null; entry: KeptEntry | null }> {
  const [snap] = await db.getAll(readingsRef(db, projectId), {
    fieldMask: ["mark", audience],
  });
  return {
    mark: markSchema.parse(snap?.get("mark")),
    entry: entrySchema.safeParse(snap?.get(audience)).data ?? null,
  };
}

/**
 * Keep readings, unless something was written since `mark` was read, the
 * project is gone, or a later reading is kept already. Losing a race only
 * means the next read works them out again, so nothing here fails a read.
 */
export async function keepReadings(
  db: Firestore,
  projectId: string,
  audience: ReadingsAudience,
  mark: string | null,
  entry: KeptEntry,
): Promise<void> {
  const ref = readingsRef(db, projectId);
  await db
    .runTransaction(
      async (tx) => {
        const [project, kept] = await tx.getAll(
          projectRef(db, projectId),
          ref,
          { fieldMask: ["mark", `${audience}.asOf`, `${audience}.version`] },
        );
        if (
          !project?.exists ||
          markSchema.parse(kept?.get("mark")) !== mark ||
          (kept?.get(`${audience}.version`) === entry.version &&
            Number(kept.get(`${audience}.asOf`)) > entry.asOf)
        ) {
          return;
        }
        tx.set(ref, { mark, [audience]: entry }, { merge: true });
      },
      { maxAttempts: 1 },
    )
    .catch(() => undefined);
}
