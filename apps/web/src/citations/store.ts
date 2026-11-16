import type { DocumentData, Firestore } from "firebase-admin/firestore";

import { SavedCitationKitSchema } from "./contracts";

export interface CitationKitStore {
  /** Saved SOC codes, most recently saved first. */
  read(uid: string): Promise<string[]>;
  /** Replaces the saved list through `change`, atomically. */
  update(
    uid: string,
    change: (occupations: readonly string[]) => string[],
    now: string,
  ): Promise<string[]>;
}

export function firestoreCitationKitStore(db: Firestore): CitationKitStore {
  const kit = (uid: string) =>
    db
      .collection("builders")
      .doc(uid)
      .collection("privateContext")
      .doc("citationKit");
  const saved = (data: DocumentData | undefined): string[] => {
    const parsed = SavedCitationKitSchema.safeParse(data);
    return parsed.success ? parsed.data.occupations : [];
  };

  return {
    async read(uid) {
      return saved((await kit(uid).get()).data());
    },

    async update(uid, change, now) {
      return db.runTransaction(async (transaction) => {
        const ref = kit(uid);
        const occupations = change(saved((await transaction.get(ref)).data()));
        transaction.set(
          ref,
          SavedCitationKitSchema.parse({ occupations, updatedAt: now }),
        );
        return occupations;
      });
    },
  };
}
