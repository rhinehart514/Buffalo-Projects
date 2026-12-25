import type { DocumentSnapshot, Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { projectRef } from "./collectionsStore";
import { readingsRef } from "./evidenceStore";

/*
 * A project's computed readings, kept beside its folded state so asking again
 * doesn't read twelve weeks of events again. One document per project:
 * `mark`, a random id every write that can change a reading replaces in its
 * own commit (`evidenceWriter`), and one entry per audience, each with the mark
 * it was read under. An entry counts only while that is still the mark, so one
 * kept late, after a write, is never shown. A project's kept state
 * (foldStore.ts) goes by the same mark.
 *
 * A write to source facts alone replaces `facts` instead: readings use them, a
 * project's state doesn't, so the nightly reader leaves every state kept.
 *
 * That is checked on reading, not on keeping. A transaction, or a condition on
 * when the document last changed, makes people opening a project at once hold
 * each other for seconds.
 */

/**
 * Who the readings are for: the project's own people, private sources
 * included, or anyone else allowed to see it. Never read one for the other.
 */
export type ReadingsAudience = "own" | "shown";

const entrySchema = z.object({
  /** The project's mark before its events were read; null: nothing had marked it. */
  mark: z.string().nullable(),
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
export type KeptEntry = Omit<z.infer<typeof entrySchema>, "mark">;

const markSchema = z.string().nullable().catch(null);

/** The last write to a project's events or sources; null before the first one marked. */
export function recordMark(snap: DocumentSnapshot | undefined): string | null {
  return markSchema.parse(snap?.get("mark"));
}

/** What readings go by: that, and the last write to source facts alone. */
function readingsMark(snap: DocumentSnapshot | undefined): string | null {
  const facts = markSchema.parse(snap?.get("facts"));
  return facts ? `${recordMark(snap) ?? ""}+${facts}` : recordMark(snap);
}

/** What was there before the events were read: hand it to `keepReadings`. */
interface SeenReadings {
  readonly exists: boolean;
  readonly mark: string | null;
  /** What is kept for this audience, when nothing was written since. */
  readonly entry: KeptEntry | null;
}

/** Ask before reading the events, never after. */
export async function keptReadings(
  db: Firestore,
  projectId: string,
  audience: ReadingsAudience,
): Promise<SeenReadings> {
  const [snap] = await db.getAll(readingsRef(db, projectId), {
    fieldMask: ["mark", "facts", audience],
  });
  const mark = readingsMark(snap);
  const entry = entrySchema.safeParse(snap?.get(audience)).data;
  return {
    exists: snap?.exists ?? false,
    mark,
    entry: entry?.mark === mark ? entry : null,
  };
}

/**
 * Keep readings under the mark seen before their events were read. An update
 * fails on a document that isn't there, so a read that outlives its project
 * can't bring its readings back. Losing any race only means the next read
 * works them out again, so nothing here fails a read.
 */
export async function keepReadings(
  db: Firestore,
  projectId: string,
  audience: ReadingsAudience,
  seen: SeenReadings,
  entry: KeptEntry,
): Promise<void> {
  const ref = readingsRef(db, projectId);
  try {
    if (!seen.exists) {
      // Nothing recorded since marks began: an empty document to keep them in,
      // taken back if the project went meanwhile.
      await ref.set({}, { merge: true });
      if (!(await projectRef(db, projectId).get()).exists) {
        await ref.delete();
        return;
      }
    }
    await ref.update({ [audience]: { ...entry, mark: seen.mark } });
  } catch {
    // The project is gone, or the database is busy.
  }
}
