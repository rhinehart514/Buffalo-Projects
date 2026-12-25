import type { Actor, RecordEvent } from "@buffalo/schema";
import type { Firestore, Transaction } from "firebase-admin/firestore";

import { child, RECORD_COLLECTIONS } from "./collectionsStore";
import { sha256 } from "./core";
import { dropReadings } from "./readingsCache";

/** What the record writes about itself, in the same write as the change: who was added, what was attached. */
export function writeInternalEvent(
  tx: Transaction,
  db: Firestore,
  projectId: string,
  actor: Actor,
  now: Date,
  kind: "project" | "source",
  title: string,
  discriminator: string,
  extra: { sourceId?: string } = {},
): void {
  const id = sha256(`${projectId}\n${kind}\n${discriminator}`).slice(0, 40);
  const event: RecordEvent = {
    id,
    projectId,
    kind,
    title,
    body: null,
    at: now.toISOString(),
    recordedAt: now.toISOString(),
    actor,
    holderId:
      actor.kind === "person"
        ? actor.id
        : actor.kind === "agent"
          ? actor.holderId
          : null,
    sourceId: extra.sourceId ?? null,
    url: null,
    data: null,
    contentHash: sha256(`${kind}\n${title}\n${discriminator}`),
    supersedeKey: null,
    loopId: null,
    expiresAt: null,
    published: false,
  };
  tx.set(child(db, projectId, RECORD_COLLECTIONS.events, id), event);
  dropReadings(tx, db, projectId);
}
