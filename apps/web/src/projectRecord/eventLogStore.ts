import {
  recordEventSchema,
  type Actor,
  type RecordEvent,
} from "@buffalo/schema";
import type {
  DocumentData,
  Firestore,
  Transaction,
} from "firebase-admin/firestore";

import { NOTE_CHANGED, NOTE_REMOVED, sha256 } from "./core";
import { evidenceWriter } from "./evidenceStore";

// A fork is its starter's own: neither timeline names the other project, and
// whoever can read both sees them linked (`readLineage`).
export const FORKED_FROM = "Forked from another project";
export const FORKED_INTO = "Forked into a new project";

/** How lines stored before 2027 began when they quoted a project's name or the owners' notes. */
const QUOTED: readonly (readonly [prefix: string, title: string])[] = [
  ["Forked from ", FORKED_FROM],
  ["Forked into ", FORKED_INTO],
  ["Brief: ", NOTE_CHANGED],
  ["Removed: ", NOTE_REMOVED],
];

/**
 * A stored event as anyone may read it; null for one this release can't. Every
 * read of a project's timeline comes through here, so what an older line
 * quoted is never shown again.
 */
export function readStoredEvent(
  data: DocumentData | undefined,
): RecordEvent | null {
  const event = recordEventSchema.safeParse(data).data;
  if (!event) {
    return null;
  }
  const quoted =
    event.kind === "project"
      ? QUOTED.find(([prefix]) => event.title.startsWith(prefix))
      : undefined;
  return quoted ? { ...event, title: quoted[1] } : event;
}

/** The same, for a read that must not go on without it. */
export function storedEvent(data: DocumentData | undefined): RecordEvent {
  const event = readStoredEvent(data);
  // Parsed again only to say what is wrong with it.
  return event ?? recordEventSchema.parse(data);
}

/** The id of a line the record wrote about itself, from what the line is about. */
export function internalEventId(
  projectId: string,
  kind: "project" | "source",
  discriminator: string,
): string {
  return sha256(`${projectId}\n${kind}\n${discriminator}`).slice(0, 40);
}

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
  const id = internalEventId(projectId, kind, discriminator);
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
  evidenceWriter(tx, db, projectId).set("events", id, event);
}
