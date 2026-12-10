import "server-only";

import type { Firestore } from "firebase-admin/firestore";

import { type ActorGrant, RecordRuleBroken } from "./core";
import { actOnLoop, recordEvents } from "./store";

/**
 * What the people on a project do to its open items from the board: say a
 * new one and hand it to someone, hand one on, or finish one. Each is the
 * record's own task and loop rules; nothing here is new authority.
 */

/** A new task in a person's words, held by whoever it was handed to. */
export async function handTask(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  text: string,
  to: string,
  now: Date,
): Promise<string> {
  if (grant.actor.kind !== "person") {
    throw new RecordRuleBroken("forbidden", "Only a person hands work here");
  }
  const [result] = await recordEvents(
    db,
    grant,
    projectId,
    [
      {
        clientId: `hand:${grant.principalId}:${now.getTime()}`,
        kind: "task",
        title: text,
      },
    ],
    now,
  );
  const loopId = result?.loopId;
  if (!loopId) {
    throw new RecordRuleBroken("conflict", "That was already said");
  }
  await actOnLoop(
    db,
    grant,
    projectId,
    loopId,
    { action: "assign", to: { holderId: to, label: null } },
    now,
  );
  return loopId;
}

/** Hand an open item to someone on the project. */
export async function handItem(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  loopId: string,
  to: string,
  now: Date,
): Promise<void> {
  await actOnLoop(
    db,
    grant,
    projectId,
    loopId,
    { action: "assign", to: { holderId: to, label: null } },
    now,
  );
}

/** Close an open item as done. */
export async function finishItem(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  loopId: string,
  now: Date,
): Promise<void> {
  await actOnLoop(
    db,
    grant,
    projectId,
    loopId,
    { action: "close", outcome: "done", evidence: [] },
    now,
  );
}
