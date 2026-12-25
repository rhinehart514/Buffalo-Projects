import {
  FieldValue,
  type DocumentData,
  type Firestore,
} from "firebase-admin/firestore";
import { z } from "zod";

/*
 * What the record reads of a person's account as stored (their Builder, who a
 * handle names) and the one line it adds to it: where a source says they are.
 * Everything else about an account is the builders folder's.
 */

const handleSchema = z.object({
  uid: z.string().min(1),
  retiredAt: z.unknown().optional(),
});

const builders = (db: Firestore) => db.collection("builders");

const handleEntry = (db: Firestore, handle: string) =>
  db.collection("handleIndex").doc(handle).get();

/** A Builder as stored, or null when the account has none. */
export async function readStoredBuilder(
  db: Firestore,
  uid: string,
): Promise<DocumentData | null> {
  return (await builders(db).doc(uid).get()).data() ?? null;
}

/** The account a handle names today or once did, from the index alone. */
export async function uidOfHandle(
  db: Firestore,
  handle: string,
): Promise<string | null> {
  const entry = await handleEntry(db, handle);
  return handleSchema.safeParse(entry.data()).data?.uid ?? null;
}

export interface HandleHolder {
  readonly uid: string;
  readonly stored: DocumentData;
  /** Set when the index named them: whether they have since moved to another handle. */
  readonly indexed: { readonly retired: boolean } | null;
}

/** Whose handle this is, with their Builder. */
export async function readHandleHolder(
  db: Firestore,
  handle: string,
): Promise<HandleHolder | null> {
  const index = await handleEntry(db, handle);
  if (index.exists) {
    const entry = handleSchema.safeParse(index.data()).data;
    const stored = entry ? await readStoredBuilder(db, entry.uid) : null;
    return entry && stored
      ? {
          uid: entry.uid,
          stored,
          indexed: {
            retired: entry.retiredAt !== undefined && entry.retiredAt !== null,
          },
        }
      : null;
  }
  // Builders from before handleIndex: one unambiguous owner, or nobody.
  const legacy = await builders(db)
    .where("handle", "==", handle)
    .limit(2)
    .get();
  const only = legacy.docs.length === 1 ? legacy.docs[0] : undefined;
  return only ? { uid: only.id, stored: only.data(), indexed: null } : null;
}

/** Where a place on the Builder came from, kept beside the Builder. */
export interface PlaceEvidence {
  readonly text: string;
  readonly source: string;
  readonly checkedAt: string;
}

/** Keep where a source says they are, or take it off with null. */
export async function savePlaceEvidence(
  db: Firestore,
  uid: string,
  evidence: PlaceEvidence | null,
): Promise<void> {
  await builders(db)
    .doc(uid)
    .update({ placeEvidence: evidence ?? FieldValue.delete() });
}
