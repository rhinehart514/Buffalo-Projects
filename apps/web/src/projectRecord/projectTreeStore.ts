import { recordSourceSchema } from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import { projectRef, RECORD_COLLECTIONS } from "./collectionsStore";
import { sha256 } from "./core";
import { readingsRef } from "./evidenceStore";
import { stateDoc } from "./foldStore";
import { deleteProjectPhotos } from "./photoFiles";
import { removeBoardPins } from "./sharedBoardsStore";
import { deleteProjectSignals } from "./signalStore";
import { waitingRepoRef } from "./sourceProofStore";
import { deleteProjectSourceSecrets } from "./sourceSecretStore";

/** A project nobody else is on: its source claims first, then the whole tree. */
export async function deleteProjectTree(db: Firestore, projectId: string) {
  await removeBoardPins(db, projectId);
  const base = projectRef(db, projectId);
  const sources = await base.collection(RECORD_COLLECTIONS.sources).get();
  const keyRefs = sources.docs.flatMap((d) => {
    const source = recordSourceSchema.safeParse(d.data()).data;
    return source
      ? [
          db.collection(RECORD_COLLECTIONS.sourceKeys).doc(sha256(source.key)),
          // A repository still waiting holds no address, only this note.
          waitingRepoRef(db, source.key, projectId),
        ]
      : [];
  });
  const keySnaps = keyRefs.length ? await db.getAll(...keyRefs) : [];
  const batch = db.batch();
  for (const snap of keySnaps) {
    if (snap.exists && snap.get("projectId") === projectId) {
      batch.delete(snap.ref);
    }
  }
  await batch.commit();
  // What lives beside the project and names it goes with it.
  for (const [name, field] of [
    [RECORD_COLLECTIONS.joins, "projectId"],
    [RECORD_COLLECTIONS.shareLinks, "projectId"],
    [RECORD_COLLECTIONS.cards, "projectId"],
    [RECORD_COLLECTIONS.teamLinks, "projectId"],
    // The page first: an order needs it, so none arrives behind this.
    [RECORD_COLLECTIONS.orderPages, "projectId"],
    [RECORD_COLLECTIONS.orders, "projectId"],
    // The same: an answer and a wake-up both need the scout.
    [RECORD_COLLECTIONS.scouts, "projectId"],
    [RECORD_COLLECTIONS.scoutAnswers, "projectId"],
    [RECORD_COLLECTIONS.eventCalls, "projectId"],
    [RECORD_COLLECTIONS.handoffs, "projectId"],
    // A fork's link to where it came from, both ways: nowhere to go once gone.
    [RECORD_COLLECTIONS.lineage, "childId"],
    [RECORD_COLLECTIONS.lineage, "parentId"],
  ] as const) {
    const held = await db.collection(name).where(field, "==", projectId).get();
    for (const doc of held.docs) {
      await doc.ref.delete();
    }
  }
  await deleteProjectSignals(db, projectId);
  await deleteProjectSourceSecrets(db, projectId);
  await deleteProjectPhotos(db, projectId);
  await db.recursiveDelete(base);
  // A photo someone was adding as the tree went goes too.
  await deleteProjectPhotos(db, projectId);
  // The same for an order page someone was saving, under the project's own id.
  await db.collection(RECORD_COLLECTIONS.orderPages).doc(projectId).delete();
  await db.collection(RECORD_COLLECTIONS.scouts).doc(projectId).delete();
  // A read still running may have kept its readings or state while the tree
  // went; with the project gone nothing keeps them again.
  const kept = db.batch();
  kept.delete(readingsRef(db, projectId));
  kept.delete(stateDoc(db, projectId, "current"));
  kept.delete(stateDoc(db, projectId, "trend"));
  await kept.commit();
}
