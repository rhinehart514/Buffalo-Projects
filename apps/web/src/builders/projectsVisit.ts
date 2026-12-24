import type { DocumentReference, Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { PROJECTS_VISITS_COLLECTION } from "./personalData";

// When a person last looked at Projects (docs/product.md, 12/14), so rows
// that changed since then rise with a quiet "since Tue" mark. Their own,
// never shared or read by anyone else: one document per account in
// `projectsVisits`, read and written only by the server for that account,
// and deleted with the account (account/deletion.ts).

/** Looks this close together are one sitting: a reload keeps its marks. */
const SITTING_MS = 30 * 60_000;

const visitSchema = z.object({
  /** The last time the page was open. */
  seenAt: z.string(),
  /** What this sitting compares against: the end of the sitting before. */
  since: z.string().nullable(),
});

/**
 * Records a look at Projects and returns what it compares against: the last
 * look of the sitting before, or null on the first look ever. A look within
 * thirty minutes of the last continues the same sitting.
 */
export function lookAtProjects(
  db: Firestore,
  uid: string,
  now: Date,
): Promise<string | null> {
  return lookAt(db, db.collection(PROJECTS_VISITS_COLLECTION).doc(uid), now);
}

/**
 * Records a look at one place, kept in `ref`, and returns the end of the
 * sitting before (null on the first look ever). Saved keeps its own.
 */
export function lookAt(
  db: Firestore,
  ref: DocumentReference,
  now: Date,
): Promise<string | null> {
  return db.runTransaction(async (transaction) => {
    const stored = visitSchema.safeParse((await transaction.get(ref)).data());
    const at = now.toISOString();
    const since = !stored.success
      ? null
      : now.getTime() - Date.parse(stored.data.seenAt) > SITTING_MS
        ? stored.data.seenAt
        : stored.data.since;
    transaction.set(ref, { seenAt: at, since });
    return since;
  });
}

/** The look a place compares against, read without recording a new one. */
export async function lastLook(ref: DocumentReference): Promise<string | null> {
  const stored = visitSchema.safeParse((await ref.get()).data());
  return stored.success ? stored.data.since : null;
}
