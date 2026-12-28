import "server-only";

import { createHash } from "node:crypto";

import { Timestamp, type Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { keptFor, tooMuch, type Keep, type Kept } from "@/kernel/keep";

/*
 * capabilityKeep/{sha256 of the shelf id} { json, version, expiresAt }
 *
 * What capabilities remember between calls, shared by every server: questions
 * waiting on a person, a page two people have open. Firestore clears it a week
 * after its last change (firestore.indexes.json). A person's own lasting
 * things belong under their account, in the domain that owns them, where
 * deleting the account deletes them.
 */
export const CAPABILITY_KEEP = "capabilityKeep";

const storedSchema = z.object({
  json: z.string(),
  version: z.number().int().min(1),
  expiresAt: z.instanceof(Timestamp),
});

export function createFirestoreKeep(
  db: () => Firestore,
  now: () => number = Date.now,
): Keep {
  const refOf = (id: string) =>
    db()
      .collection(CAPABILITY_KEEP)
      .doc(createHash("sha256").update(id).digest("hex"));
  const heldIn = (doc: {
    readonly exists: boolean;
    data(): unknown;
  }): Kept<string> | null => {
    if (!doc.exists) {
      return null;
    }
    const { json, version, expiresAt } = storedSchema.parse(doc.data());
    return expiresAt.toMillis() > now() ? { version, value: json } : null;
  };
  return {
    read: async (id) => heldIn(await refOf(id).get()),
    change: (id, change) =>
      db().runTransaction(async (tx) => {
        const ref = refOf(id);
        const before = heldIn(await tx.get(ref));
        const value = change(before?.value ?? null);
        tooMuch(value);
        const version = (before?.version ?? 0) + 1;
        tx.set(ref, {
          json: value,
          version,
          expiresAt: Timestamp.fromMillis(keptFor(now())),
        });
        return { version, value };
      }),
    watch(id, changed) {
      let first = true;
      return refOf(id).onSnapshot(
        () => {
          // The first says what is there now, which whoever watches just read.
          if (!first) {
            changed();
          }
          first = false;
        },
        // The stream ends and the page comes back for a new one (client.ts).
        () => undefined,
      );
    },
  };
}
