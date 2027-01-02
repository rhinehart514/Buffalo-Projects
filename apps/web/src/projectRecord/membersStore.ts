import {
  recordProjectSchema,
  type Actor,
  type RecordProject,
} from "@buffalo/schema";
import type { Firestore, Transaction } from "firebase-admin/firestore";

import { projectRef, RECORD_COLLECTIONS } from "./collectionsStore";
import { memberIdsOf } from "./core";
import { writeInternalEvent } from "./eventLogStore";
import { readOpenHandoffs, writeLeavingHandoffs } from "./handoffStore";
import { forgetBoardGrants } from "./sharedBoardsStore";
import { heldSecretsIn, type HeldKey } from "./sourceSecretStore";
import { starterIn } from "./starterStore";

/**
 * The reads a change of who is on a project needs, in a transaction, and the
 * writes that follow: what someone who left was handed, their keys and
 * board grants go with them, and open handoffs that waited on them are handed
 * on. Every read happens here, before any write. `touched` are the people
 * whose board grants are forgotten. `held` are the source keys deleted with
 * them, for the caller to end (`endKeys`) once the transaction is through.
 */
export async function prepareMembers(
  tx: Transaction,
  db: Firestore,
  project: RecordProject,
  members: RecordProject["members"],
  touched: readonly string[],
): Promise<{
  write: (actor: Actor, now: Date, title: string) => RecordProject;
  held: readonly HeldKey[];
}> {
  const projectId = project.id;
  {
    // Work handed to someone who left (stored before 12/12) goes with them.
    const gone = Object.keys(project.members).filter((uid) => !members[uid]);
    const handed = await Promise.all(
      gone.flatMap((uid) => [
        tx.get(
          db
            .collection(RECORD_COLLECTIONS.inbox)
            .where("projectId", "==", projectId)
            .where("holderId", "==", uid),
        ),
        // Which of their agents read the brief, kept before 12/12, goes too.
        tx.get(
          projectRef(db, projectId)
            .collection(RECORD_COLLECTIONS.briefReads)
            .where("holderId", "==", uid),
        ),
      ]),
    );
    // Open handoffs that waited on someone who left are handed on.
    const openHandoffs = gone.length
      ? await readOpenHandoffs(db, tx, projectId)
      : [];
    // Keys someone brought leave the project with them.
    const keys = await heldSecretsIn(tx, db, projectId, gone);
    // The project link they sent stops opening with them: nobody else's does.
    const sent = gone.length
      ? (
          await tx.get(
            db
              .collection(RECORD_COLLECTIONS.shareLinks)
              .where("projectId", "==", projectId),
          )
        ).docs.filter(
          (doc) =>
            gone.includes(String(doc.get("ownerUid"))) &&
            doc.get("result") === undefined,
        )
      : [];
    const starter = await starterIn(tx, db, project);
    // forgetBoardGrants reads, then writes: it runs after every other read.
    if (touched.length) {
      await forgetBoardGrants(tx, db, projectId, [...touched]);
    }
    const write = (actor: Actor, now: Date, title: string) => {
      for (const doc of handed.flatMap((snap) => snap.docs)) {
        tx.delete(doc.ref);
      }
      writeLeavingHandoffs(tx, openHandoffs, gone, members, now);
      for (const { ref } of [...keys, ...sent]) {
        tx.delete(ref);
      }
      const next = recordProjectSchema.parse({
        ...project,
        members,
        memberIds: memberIdsOf(project, members),
        updatedAt: now.toISOString(),
        revision: project.revision + 1,
      });
      tx.set(projectRef(db, projectId), next);
      starter.passOn(next);
      writeInternalEvent(
        tx,
        db,
        projectId,
        actor,
        now,
        "project",
        title,
        `rev${next.revision}`,
      );
      return next;
    };
    return { write, held: keys };
  }
}
