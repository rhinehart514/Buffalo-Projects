import {
  recordSourceSchema,
  type RecordSource,
  type SourceKind,
} from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import { child, RECORD_COLLECTIONS } from "./collectionsStore";
import {
  authorize,
  RecordRuleBroken,
  sha256,
  sourceKey,
  type ActorGrant,
} from "./core";
import { writeInternalEvent } from "./eventLogStore";
import { evidenceWriter } from "./evidenceStore";
import { holderOfKey } from "./sourceHolderStore";
import { mayWait, waitingRepoRef } from "./sourceProofStore";
import { attachSource, loadProject, unconfirmedCopies } from "./store";

/*
 * What happens to a source that waited on proof: its page showed the code and
 * it holds its address, or another project confirmed first and it comes off.
 */

/**
 * attachSource, except that when another project confirmed the address first
 * this person's own unconfirmed copies of it come off, and the line says so.
 */
export async function attachOrRelease(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  input: Parameters<typeof attachSource>[3],
  now: Date,
): Promise<RecordSource> {
  try {
    return await attachSource(db, grant, projectId, input, now);
  } catch (error) {
    if (
      error instanceof RecordRuleBroken &&
      error.code === "taken" &&
      (await releaseTakenCopies(db, grant, input.kind, input.ref, now)) > 0
    ) {
      throw new RecordRuleBroken(
        "taken",
        "Someone confirmed that address on their own project first, so it was taken off this one",
      );
    }
    throw error;
  }
}

/** What came of confirming a source: it holds its address now, or someone else's project confirmed it first. */
export type Confirmed = "confirmed" | "taken";

/**
 * A source's own page showed its code: it holds its address from now on.
 * When another project confirmed the same address first, this one's
 * unconfirmed copy is taken off, and the caller says so in plain words.
 */
export async function confirmSource(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  sourceId: string,
  now: Date,
): Promise<{ outcome: Confirmed; source: RecordSource }> {
  const settled = await settleSource(db, grant, projectId, sourceId, now, true);
  return {
    outcome: settled.outcome === "taken" ? "taken" : "confirmed",
    source: settled.source,
  };
}

/**
 * Take an unconfirmed source off its project when another project has
 * confirmed the same address; anything else stays as it is. Whether it was.
 */
export async function releaseIfTaken(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  sourceId: string,
  now: Date,
): Promise<boolean> {
  const { outcome } = await settleSource(
    db,
    grant,
    projectId,
    sourceId,
    now,
    false,
  );
  return outcome === "taken";
}

async function settleSource(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  sourceId: string,
  now: Date,
  shown: boolean,
): Promise<{ outcome: Confirmed | "waiting"; source: RecordSource }> {
  return db.runTransaction(async (tx) => {
    const project = await loadProject(db, projectId, tx);
    authorize(grant, project, "sources");
    const ref = child(db, projectId, RECORD_COLLECTIONS.sources, sourceId);
    const snap = await tx.get(ref);
    if (!snap.exists) {
      throw new RecordRuleBroken("not-found", "That source is already gone");
    }
    const source = recordSourceSchema.parse(snap.data());
    const keyRef = db
      .collection(RECORD_COLLECTIONS.sourceKeys)
      .doc(sha256(source.key));
    const holder = await holderOfKey(db, source.key, tx);
    if (holder && holder.projectId !== projectId) {
      evidenceWriter(tx, db, projectId).delete("sources", sourceId);
      tx.delete(waitingRepoRef(db, source.key, projectId));
      writeInternalEvent(
        tx,
        db,
        projectId,
        grant.actor,
        now,
        "source",
        `Took off ${source.label}: another project confirmed it first`,
        `released:${source.id}:${now.getTime()}`,
        { sourceId: source.id },
      );
      return { outcome: "taken" as const, source };
    }
    if (!source.proof) {
      return { outcome: "confirmed" as const, source };
    }
    if (!shown) {
      return { outcome: "waiting" as const, source };
    }
    const { proof, ...confirmed } = source;
    tx.set(keyRef, { key: source.key, projectId, sourceId: source.id });
    tx.delete(waitingRepoRef(db, source.key, projectId));
    evidenceWriter(tx, db, projectId).set("sources", sourceId, confirmed);
    writeInternalEvent(
      tx,
      db,
      projectId,
      grant.actor,
      now,
      "source",
      `Confirmed ${source.label}: its ${source.kind === "repo" ? "description" : "own page"} shows ${proof.code}`,
      `confirm:${source.id}:${now.getTime()}`,
      { sourceId: source.id },
    );
    return {
      outcome: "confirmed" as const,
      source: recordSourceSchema.parse(confirmed),
    };
  });
}

/**
 * Someone else's project confirmed this address: this person's unconfirmed
 * copies of it are taken off, each project saying so. How many were.
 */
export async function releaseTakenCopies(
  db: Firestore,
  grant: ActorGrant,
  kind: SourceKind,
  ref: string,
  now: Date,
): Promise<number> {
  if (!mayWait(kind, ref)) {
    return 0;
  }
  let released = 0;
  for (const { project, source } of await unconfirmedCopies(
    db,
    grant,
    sourceKey(kind, ref),
  )) {
    released += (await releaseIfTaken(db, grant, project.id, source.id, now))
      ? 1
      : 0;
  }
  return released;
}
