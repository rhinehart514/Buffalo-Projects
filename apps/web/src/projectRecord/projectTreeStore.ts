import type { Firestore } from "firebase-admin/firestore";

import {
  findProject,
  projectRef,
  RECORD_COLLECTIONS,
} from "./collectionsStore";
import { internalEventId } from "./eventLogStore";
import { evidenceWriter, readingsRef } from "./evidenceStore";
import { stateDoc } from "./foldStore";
import { scopeKey } from "./handoffRules";
import { deleteProjectPhotos } from "./photoFiles";
import { removeBoardPins } from "./sharedBoardsStore";
import { deleteProjectSignals } from "./signalStore";
import { releaseClaimsOf } from "./sourceHolderStore";
import { deleteProjectSourceSecrets } from "./sourceSecretStore";

/** The line a fork left on the project it came from goes with the fork. */
async function forgetForkLine(db: Firestore, childId: string) {
  const lineage = await db
    .collection(RECORD_COLLECTIONS.lineage)
    .doc(childId)
    .get();
  if (!lineage.exists) {
    return;
  }
  const parentId = String(lineage.get("parentId"));
  const line = internalEventId(parentId, "project", `fork:${childId}`);
  await db.runTransaction(async (tx) => {
    if (await findProject(db, parentId, tx)) {
      evidenceWriter(tx, db, parentId).delete("events", line);
    }
  });
}

/** A project nobody else is on: its source claims first, then the whole tree. */
export async function deleteProjectTree(db: Firestore, projectId: string) {
  await removeBoardPins(db, projectId);
  const base = projectRef(db, projectId);
  await releaseClaimsOf(db, projectId);
  await forgetForkLine(db, projectId);
  // What lives beside the project and names it goes with it.
  const scope = scopeKey({ kind: "project", id: projectId });
  for (const [name, field, value = projectId] of [
    // Each ask an agent made of its person, and what each finished handoff
    // left on the account of whoever did it: both quote the project.
    [RECORD_COLLECTIONS.handoffRuleAsks, "projectId"],
    [RECORD_COLLECTIONS.delivered, "projectId"],
    [RECORD_COLLECTIONS.handoffRoutes, "scopeKey", scope],
    // What a team wrote about it in its own table, and asks to put it in one.
    ["teamValues", "projectId"],
    ["teamAsks", "projectId"],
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
    const held = await db.collection(name).where(field, "==", value).get();
    for (const doc of held.docs) {
      await doc.ref.delete();
    }
  }
  for (const { name, doc } of [
    { name: RECORD_COLLECTIONS.handoffRules, doc: scope },
    { name: RECORD_COLLECTIONS.handoffRuleRuns, doc: projectId },
    { name: RECORD_COLLECTIONS.starters, doc: projectId },
  ]) {
    await db.collection(name).doc(doc).delete();
  }
  await deleteProjectSignals(db, projectId);
  await deleteProjectSourceSecrets(db, projectId);
  await deleteProjectPhotos(db, projectId);
  await db.recursiveDelete(base);
  // A source attached as the tree went goes too, and lets go of its address:
  // with the project gone, nothing attaches behind this.
  await db.recursiveDelete(base);
  await releaseClaimsOf(db, projectId);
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
