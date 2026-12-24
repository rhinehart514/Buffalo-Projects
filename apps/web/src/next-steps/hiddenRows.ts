import { createHash } from "node:crypto";

import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

// builders/{uid}/weekHidden/{hash}   a new match they said is not for them

/** The rows a person marked "not for me", under their `builders/{uid}`. */
export const HIDDEN_ROWS = "weekHidden";

/** One hidden row. The digest reads these too, so it never emails one. */
export const hiddenRowSchema = z.object({ key: z.string() });

/** Firestore ids from row keys and job ids, which may hold any character. */
export function weekDocId(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 40);
}

const rowsOf = (db: Firestore, uid: string) =>
  db.collection("builders").doc(uid).collection(HIDDEN_ROWS);

/** The keys of the rows this person said are not for them. */
export async function readHiddenKeys(
  db: Firestore,
  uid: string,
): Promise<Set<string>> {
  const snapshot = await rowsOf(db, uid).get();
  return new Set(
    snapshot.docs.flatMap((doc) => {
      const parsed = hiddenRowSchema.safeParse(doc.data());
      return parsed.success ? [parsed.data.key] : [];
    }),
  );
}

export async function hideRow(
  db: Firestore,
  uid: string,
  key: string,
  hiddenAt: string,
): Promise<void> {
  await rowsOf(db, uid).doc(weekDocId(key)).set({ key, hiddenAt });
}

export async function unhideRow(
  db: Firestore,
  uid: string,
  key: string,
): Promise<void> {
  await rowsOf(db, uid).doc(weekDocId(key)).delete();
}
