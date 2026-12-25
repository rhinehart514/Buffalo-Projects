import { randomUUID } from "node:crypto";

import {
  FieldValue,
  type DocumentSnapshot,
  type Firestore,
  type Transaction,
  type WriteBatch,
} from "firebase-admin/firestore";
import { z } from "zod";

import { child, projectRef, RECORD_COLLECTIONS } from "./collectionsStore";

/*
 * A project's computed readings, kept beside its folded state so asking again
 * doesn't read twelve weeks of events again. One document per project:
 * `mark`, a random id every write that can change a reading replaces in its
 * own commit (`dropReadings`), and one entry per audience. Replacing the mark
 * drops both entries, so readings are only ever kept under the mark they were
 * read after. A project's kept state (foldStore.ts) goes by the same mark, and
 * `picture`, read from its source facts, by both.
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
 * Drop a project's kept readings and state. Every write to its events or
 * sources calls this in the same transaction or batch.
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

/**
 * The same for a write to source facts alone. A project's state reads none of
 * them, so the mark stays and the nightly reader doesn't drop every state.
 */
export function dropReadingsForFacts(
  write: WriteBatch,
  db: Firestore,
  projectId: string,
): void {
  write.set(
    readingsRef(db, projectId),
    {
      facts: randomUUID(),
      own: FieldValue.delete(),
      shown: FieldValue.delete(),
    },
    { merge: true },
  );
}

const markSchema = z.string().nullable().catch(null);

/** The id of the last write to a project's events or sources; null before the first one marked. */
export function recordMark(snap: DocumentSnapshot | undefined): string | null {
  return markSchema.parse(snap?.get("mark"));
}

/** What readings go by: the record's mark, and the last write to its source facts. */
function readingsMark(snap: DocumentSnapshot | undefined): string | null {
  const facts = markSchema.parse(snap?.get("facts"));
  return facts ? `${recordMark(snap) ?? ""}+${facts}` : recordMark(snap);
}

const pictureSchema = z.object({
  mark: z.string().nullable(),
  url: z.string().nullable(),
});

/** What `keptPicture` reads of the document. */
export const PICTURE_FIELDS = ["mark", "facts", "picture"] as const;

/**
 * The picture a project's own sources showed of themselves, as its people see
 * it: `url` once kept (null when none showed one), undefined when it has to be
 * read again. Any write to its events, sources or source facts moves the mark
 * it is kept under.
 */
export function keptPicture(snap: DocumentSnapshot | undefined): {
  readonly mark: string | null;
  readonly url: string | null | undefined;
} {
  const mark = readingsMark(snap);
  const kept = pictureSchema.safeParse(snap?.get("picture")).data;
  return { mark, url: kept && kept.mark === mark ? kept.url : undefined };
}

/** Keep that picture under the mark read before it was. Never throws. */
export async function keepPicture(
  db: Firestore,
  projectId: string,
  picture: { readonly mark: string | null; readonly url: string | null },
): Promise<void> {
  await db
    .runTransaction(async (tx) => {
      if ((await tx.get(projectRef(db, projectId))).exists) {
        tx.set(readingsRef(db, projectId), { picture }, { merge: true });
      }
    })
    .catch(() => undefined);
}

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
    fieldMask: ["mark", "facts", audience],
  });
  return {
    mark: readingsMark(snap),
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
          {
            fieldMask: [
              "mark",
              "facts",
              `${audience}.asOf`,
              `${audience}.version`,
            ],
          },
        );
        if (
          !project?.exists ||
          readingsMark(kept) !== mark ||
          (kept?.get(`${audience}.version`) === entry.version &&
            Number(kept.get(`${audience}.asOf`)) > entry.asOf)
        ) {
          return;
        }
        tx.set(ref, { [audience]: entry }, { merge: true });
      },
      { maxAttempts: 1 },
    )
    .catch(() => undefined);
}
