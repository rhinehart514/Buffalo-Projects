import type { Firestore } from "firebase-admin/firestore";

const IN_QUERY_LIMIT = 30;

export async function savedOpportunityOwners(
  db: Firestore,
  ids: readonly string[],
) {
  const uniqueIds = [...new Set(ids)];
  const owners: { uid: string; id: string }[] = [];
  for (let offset = 0; offset < uniqueIds.length; offset += IN_QUERY_LIMIT) {
    const saved = await db
      .collectionGroup("savedOpportunities")
      .where("id", "in", uniqueIds.slice(offset, offset + IN_QUERY_LIMIT))
      .get();
    for (const doc of saved.docs) {
      const uid = doc.ref.parent.parent?.id;
      if (uid) {
        owners.push({ uid, id: doc.id });
      }
    }
  }
  return owners;
}
