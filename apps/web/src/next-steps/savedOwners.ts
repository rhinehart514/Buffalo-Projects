import type { Firestore } from "firebase-admin/firestore";

/** What a person saved, under their `builders/{uid}`. */
export const SAVED_OPPORTUNITIES = "savedOpportunities";

const IN_QUERY_LIMIT = 30;

export async function savedOpportunityOwners(
  db: Firestore,
  ids: readonly string[],
) {
  const uniqueIds = [...new Set(ids)];
  const batches: string[][] = [];
  for (let offset = 0; offset < uniqueIds.length; offset += IN_QUERY_LIMIT) {
    batches.push(uniqueIds.slice(offset, offset + IN_QUERY_LIMIT));
  }
  const snapshots = await Promise.all(
    batches.map((batch) =>
      db.collectionGroup(SAVED_OPPORTUNITIES).where("id", "in", batch).get(),
    ),
  );
  const owners: { uid: string; id: string }[] = [];
  for (const saved of snapshots) {
    for (const doc of saved.docs) {
      const uid = doc.ref.parent.parent?.id;
      if (uid) {
        owners.push({ uid, id: doc.id });
      }
    }
  }
  return owners;
}
