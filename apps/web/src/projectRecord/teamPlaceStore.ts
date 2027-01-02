import type { Firestore, Transaction } from "firebase-admin/firestore";

import { RECORD_COLLECTIONS } from "./collectionsStore";

/**
 * The team a project is in, read inside a change of who is on the project;
 * null when it is in none. The team keeps everyone on it on its projects
 * (`syncTeamAccess`), so taking one of them off the project alone would only
 * last until the team is next read.
 */
export async function teamPlaceIn(
  tx: Transaction,
  db: Firestore,
  projectId: string,
): Promise<{
  readonly has: (uid: string) => Promise<boolean>;
  /** Who is on the project only because they are on the team. */
  readonly granted: readonly string[];
  /** The project is in no team after this; the team's own notes on it are the caller's to delete. */
  readonly release: () => void;
} | null> {
  const ref = db.collection(RECORD_COLLECTIONS.teamLinks).doc(projectId);
  const link = await tx.get(ref);
  if (!link.exists) {
    return null;
  }
  const granted: unknown = link.get("granted");
  return {
    has: async (uid) =>
      (
        await tx.get(
          db
            .collection("teamMembers")
            .doc(`${String(link.get("teamId"))}_${uid}`),
        )
      ).exists,
    granted: Array.isArray(granted) ? granted.map(String) : [],
    release: () => tx.delete(ref),
  };
}

/** What a team wrote about a project in its own table goes once the project is out of it. */
export async function forgetTeamValues(
  db: Firestore,
  projectId: string,
): Promise<void> {
  const values = await db
    .collection("teamValues")
    .where("projectId", "==", projectId)
    .get();
  for (const { ref } of values.docs) {
    await ref.delete();
  }
}
