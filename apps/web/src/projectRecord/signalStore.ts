import {
  recordProjectSchema,
  recordSignalSchema,
  SIGNAL_LIMITS,
  type Actor,
  type RecordLoop,
  type RecordProject,
  type RecordSignal,
  type SignalKind,
} from "@buffalo/schema";
import {
  FieldValue,
  Timestamp,
  type Firestore,
  type QueryDocumentSnapshot,
  type Transaction,
} from "firebase-admin/firestore";
import { z } from "zod";

import { projectRef, RECORD_COLLECTIONS } from "./collectionsStore";
import {
  authorize,
  MIGRATION_AGENT_KEY,
  MIGRATION_JOB,
  sha256,
  type ActorGrant,
} from "./core";

/**
 * Signals: the news for one person, written in the same transaction as the
 * change it reports, so a signal never describes something that didn't
 * happen. The notices email reads what came after its cursor.
 */

const DAY_MS = 86_400_000;

function signalsOf(db: Firestore) {
  return db.collection(RECORD_COLLECTIONS.signals);
}

/** Who an actor is as a recipient; only a person hears news. */
function recipientOf(actor: Actor): string | null {
  return actor.kind === "person" ? `p:${actor.id}` : null;
}

function owners(project: RecordProject): string[] {
  return project.memberIds.filter((uid) => project.members[uid] === "owner");
}

interface SignalInput {
  readonly project: RecordProject;
  readonly recipients: readonly string[];
  readonly kind: SignalKind;
  readonly loopId: string | null;
  readonly title: string;
  readonly by: Actor;
  readonly now: Date;
  /** What makes this change unique, so a retried write is one signal. */
  readonly key: string;
}

/** A signal as written: its commit time (`seq`) is filled in by the server. */
interface SignalWrite {
  readonly id: string;
  readonly recipient: string;
  readonly kind: SignalKind;
  readonly projectId: string;
  readonly projectName: string;
  readonly loopId: string | null;
  readonly title: string;
  readonly by: Actor;
  readonly at: string;
  readonly seq: FieldValue;
  readonly expiresAt: Timestamp;
}

/** The documents one change writes: one per recipient, never to its author. */
function signalDocs(
  input: SignalInput,
): { readonly id: string; readonly data: SignalWrite }[] {
  // Moving history in isn't news: a migration's questions wait in the record.
  if (
    (input.by.kind === "system" && input.by.job === MIGRATION_JOB) ||
    (input.by.kind === "agent" && input.by.keyId === MIGRATION_AGENT_KEY)
  ) {
    return [];
  }
  const self = recipientOf(input.by);
  // Nobody is told about their own move.
  return [...new Set(input.recipients)]
    .filter((recipient) => recipient !== self)
    .map((recipient) => {
      const id = sha256(
        `${recipient}\n${input.kind}\n${input.project.id}\n${input.key}`,
      ).slice(0, 40);
      return {
        id,
        data: {
          id,
          recipient,
          kind: input.kind,
          projectId: input.project.id,
          projectName: input.project.name,
          loopId: input.loopId,
          title: input.title.slice(0, 280),
          by: input.by,
          at: input.now.toISOString(),
          seq: FieldValue.serverTimestamp(),
          expiresAt: Timestamp.fromMillis(
            input.now.getTime() + SIGNAL_LIMITS.keepDays * DAY_MS,
          ),
        },
      };
    });
}

function write(tx: Transaction, db: Firestore, input: SignalInput): void {
  for (const doc of signalDocs(input)) {
    tx.set(signalsOf(db).doc(doc.id), doc.data);
  }
}

/** An agent proposed a company fact: the owners accept or dismiss it. */
export function signalProposed(
  tx: Transaction,
  db: Firestore,
  project: RecordProject,
  proposal: { readonly lineId: string; readonly text: string },
  by: Actor,
  now: Date,
): void {
  write(tx, db, {
    project,
    loopId: null,
    title: `Company fact to confirm: ${proposal.text}`,
    by,
    now,
    recipients: owners(project).map((uid) => `p:${uid}`),
    kind: "question",
    key: `proposed:${proposal.lineId}`,
  });
}

/** Who hears that an item now sits with someone: the person it was handed to. */
function handedTo(loop: RecordLoop): string[] {
  const to = loop.assignee;
  return to && to.label === null ? [`p:${to.holderId}`] : [];
}

/** A loop just opened: the person it was handed to, or the owners it asks. */
export function signalOpened(
  tx: Transaction,
  db: Firestore,
  project: RecordProject,
  loop: RecordLoop,
  by: Actor,
  now: Date,
): void {
  const base = { project, loopId: loop.id, title: loop.title, by, now };
  if (loop.assignee) {
    write(tx, db, {
      ...base,
      recipients: handedTo(loop),
      kind: "handed",
      key: `${loop.id}:open`,
    });
  }
  const toOwners = owners(project).map((uid) => `p:${uid}`);
  // Anything only a person can close (a request, a question, an agent's
  // decision) reaches the owners, who are the only ones able to close it.
  if (loop.kind === "request" || loop.needs === "person") {
    write(tx, db, {
      ...base,
      recipients: toOwners,
      kind: loop.kind === "request" ? "request-opened" : "question",
      key: `${loop.id}:open`,
    });
    return;
  }
  // Serious work the record raised itself (a nightly check that came back)
  // with nobody to hand it to lands with the owners.
  if (
    !loop.assignee &&
    loop.openedBy.kind === "system" &&
    (loop.severity === "high" || loop.severity === "critical")
  ) {
    write(tx, db, {
      ...base,
      recipients: toOwners,
      kind: "handed",
      key: `${loop.id}:open`,
    });
  }
}

/** A loop moved: handed on, answered, or finished by someone other than who wrote it. */
export function signalChanged(
  tx: Transaction,
  db: Firestore,
  project: RecordProject,
  before: RecordLoop,
  after: RecordLoop,
  by: Actor,
  now: Date,
): void {
  const base = { project, loopId: after.id, by, now };
  if (after.assignee && after.revision !== before.revision) {
    const moved =
      before.assignee?.holderId !== after.assignee.holderId ||
      before.assignee.label !== after.assignee.label;
    if (moved) {
      write(tx, db, {
        ...base,
        title: after.title,
        recipients: handedTo(after),
        kind: "handed",
        key: `${after.id}:${after.revision}`,
      });
    }
  }
  if (after.state !== "closed" || before.state === "closed") {
    return;
  }
  // The agent that asked reads the answer from the record itself.
  if (after.kind === "request") {
    return;
  }
  const outcome = after.outcome === "done" ? "done" : "dropped";
  const writer = recipientOf(after.openedBy);
  if (writer) {
    write(tx, db, {
      ...base,
      title: `${outcome === "done" ? "Done" : "Dropped"}: ${after.title}`,
      recipients: [writer],
      kind: "came-back",
      key: `${after.id}:closed`,
    });
  }
}

/**
 * Someone asked to work on a project, or joined it: the owners hear the ask,
 * and everyone on it, the newcomer included, hears the join.
 */
export function signalJoin(
  tx: Transaction,
  db: Firestore,
  project: RecordProject,
  change: {
    readonly kind: "join-asked" | "joined";
    /** Unique per ask or per join, so a retried write is one signal. */
    readonly key: string;
    readonly title: string;
    readonly by: Actor;
    readonly now: Date;
  },
): void {
  write(tx, db, {
    project,
    loopId: null,
    title: change.title,
    by: change.by,
    now: change.now,
    recipients:
      change.kind === "join-asked"
        ? owners(project).map((uid) => `p:${uid}`)
        : project.memberIds.map((uid) => `p:${uid}`),
    kind: change.kind,
    key: `${change.kind}:${change.key}`,
  });
}

/** A project undone (a rolled-back move) takes its news with it. */
export async function deleteProjectSignals(
  db: Firestore,
  projectId: string,
): Promise<void> {
  const snap = await signalsOf(db)
    .where("projectId", "==", projectId)
    .limit(2000)
    .get();
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = db.batch();
    for (const doc of snap.docs.slice(i, i + 400)) {
      batch.delete(doc.ref);
    }
    await batch.commit();
  }
}

/* Reading */

function cursorOf(stamp: Timestamp): string {
  return `${stamp.seconds}.${String(stamp.nanoseconds).padStart(9, "0")}`;
}

function stampOf(cursor: string): Timestamp {
  const [seconds, nanos] = cursor.split(".");
  return new Timestamp(Number(seconds), Number(nanos));
}

/** A signal as stored: its commit time is the cursor, and it lapses. */
const storedSignalSchema = recordSignalSchema.omit({ cursor: true }).extend({
  seq: z.instanceof(Timestamp),
  expiresAt: z.instanceof(Timestamp),
});
type StoredSignal = z.infer<typeof storedSignalSchema>;

/** Committed signals only: a pending server timestamp has no cursor yet. */
function stored(docs: readonly QueryDocumentSnapshot[]): StoredSignal[] {
  return docs.flatMap((doc) => {
    const parsed = storedSignalSchema.safeParse(doc.data());
    return parsed.success ? [parsed.data] : [];
  });
}

/**
 * What changed for this person after `since`, on projects they can still
 * read. Without `since` it starts from now: what's already waiting is the
 * inbox's job.
 */
export async function readSignals(
  db: Firestore,
  grant: ActorGrant,
  since: string | undefined,
  now: Date,
): Promise<{ signals: RecordSignal[]; cursor: string }> {
  const recipient = recipientOf(grant.actor);
  const from = since ? stampOf(since) : Timestamp.fromDate(now);
  if (!recipient) {
    return { signals: [], cursor: cursorOf(from) };
  }
  const snap = await signalsOf(db)
    .where("recipient", "==", recipient)
    .where("seq", ">", from)
    .orderBy("seq")
    .limit(SIGNAL_LIMITS.perRead)
    .get();
  const last: unknown = snap.docs.at(-1)?.get("seq");
  const live = stored(snap.docs).filter(
    (signal) => signal.expiresAt.toMillis() > now.getTime(),
  );
  const ids = [...new Set(live.map((signal) => signal.projectId))];
  const snaps = ids.length
    ? await db.getAll(...ids.map((id) => projectRef(db, id)))
    : [];
  const open = new Set<string>();
  for (const project of snaps) {
    const parsed = project.exists
      ? recordProjectSchema.safeParse(project.data()).data
      : undefined;
    if (!parsed) {
      continue;
    }
    try {
      authorize(grant, parsed, "read");
      open.add(parsed.id);
    } catch {
      // Left the project: the news is gone too.
    }
  }
  return {
    signals: live
      .filter((signal) => open.has(signal.projectId))
      .map(({ seq, expiresAt: _, ...signal }) => ({
        ...signal,
        cursor: cursorOf(seq),
      })),
    // News the reader can't see (a project it left, a retired kind) still moves its cursor.
    cursor: cursorOf(last instanceof Timestamp ? last : from),
  };
}
