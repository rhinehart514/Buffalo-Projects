import {
  recordProjectSchema,
  recordSignalSchema,
  SIGNAL_LIMITS,
  type Actor,
  type RecordLoop,
  type RecordProject,
  type RecordSignal,
  type SignalKind,
  type SignalsResponse,
} from "@buffalo/schema";
import {
  FieldValue,
  Timestamp,
  type Firestore,
  type Query,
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
 * Signals: the news for one person or agent, written in the same transaction
 * as the change it reports, so a signal never describes something that didn't
 * happen. Readers ask for what came after their cursor and may wait for it.
 */

const DAY_MS = 86_400_000;

function signalsOf(db: Firestore) {
  return db.collection(RECORD_COLLECTIONS.signals);
}

/** Who an actor is as a recipient; a source or the system hears nothing. */
function recipientOf(actor: Actor): string | null {
  if (actor.kind === "person") {
    return `p:${actor.id}`;
  }
  return actor.kind === "agent" ? `a:${actor.holderId}:${actor.label}` : null;
}

/** The recipients a reader listens as. */
export function listeningAs(grant: ActorGrant): readonly string[] {
  const actor = grant.actor;
  if (actor.kind === "agent") {
    return [`a:${actor.holderId}:${actor.label}`, `a:${actor.holderId}:*`];
  }
  return actor.kind === "person" ? [`p:${actor.id}`] : [];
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

/** Everyone on a project, as people and as any of their agents. */
function everyone(project: RecordProject): string[] {
  return project.memberIds.flatMap((uid) => [`p:${uid}`, `a:${uid}:*`]);
}

/**
 * Something landed that everyone on the project works from: a teammate
 * shipped, a real check broke or came back, an application went out.
 */
export function signalProjectNews(
  tx: Transaction,
  db: Firestore,
  project: RecordProject,
  news: {
    readonly kind: "shipped" | "check-failed" | "check-fixed" | "submitted";
    readonly key: string;
    readonly title: string;
    readonly by: Actor;
    readonly now: Date;
  },
): void {
  write(tx, db, {
    project,
    loopId: null,
    recipients: everyone(project),
    ...news,
  });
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

/**
 * An active project went quiet: told once per quiet spell, however often the
 * record folds it, since the spell is keyed by the last thing that moved.
 */
export async function signalQuiet(
  db: Firestore,
  project: RecordProject,
  lastMovementAt: string | null,
  now: Date,
): Promise<void> {
  const docs = signalDocs({
    project,
    loopId: null,
    title: `Nothing moved on ${project.name} for 14 days`,
    by: { kind: "system", job: "quiet" },
    now,
    recipients: everyone(project),
    kind: "quiet",
    key: `quiet:${lastMovementAt ?? project.createdAt}`,
  });
  await Promise.all(
    docs.map((doc) =>
      signalsOf(db)
        .doc(doc.id)
        .create(doc.data)
        .catch(() => {
          // Already told about this spell.
        }),
    ),
  );
}

/** Who hears that an item now sits with someone: them, or any of their agents. */
function handedTo(loop: RecordLoop): string[] {
  const to = loop.assignee;
  if (!to) {
    return [];
  }
  return to.label === null
    ? [`p:${to.holderId}`, `a:${to.holderId}:*`]
    : [`a:${to.holderId}:${to.label}`];
}

/** A loop just opened: the person or agent it was handed to, or the owners it asks. */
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
  const outcome = after.outcome === "done" ? "done" : "dropped";
  if (after.kind === "request") {
    const asker = recipientOf(after.openedBy);
    write(tx, db, {
      ...base,
      title: `${outcome === "done" ? "Approved" : "Declined"}: ${after.title}`,
      recipients: asker ? [asker] : [],
      kind: "request-answered",
      key: `${after.id}:answer`,
    });
    return;
  }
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

/** An owner changed what agents work from: every member's agents read it again. */
export function signalBriefChanged(
  tx: Transaction,
  db: Firestore,
  project: RecordProject,
  summary: string | null,
  by: Actor,
  now: Date,
): void {
  if (!summary) {
    return;
  }
  write(tx, db, {
    project,
    loopId: null,
    title: summary,
    by,
    now,
    recipients: project.memberIds.map((uid) => `a:${uid}:*`),
    kind: "brief-changed",
    key: `brief:${project.brief.version}`,
  });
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

function query(db: Firestore, grant: ActorGrant, since: Timestamp): Query {
  return signalsOf(db)
    .where("recipient", "in", [...listeningAs(grant)])
    .where("seq", ">", since)
    .orderBy("seq")
    .limit(SIGNAL_LIMITS.perRead);
}

/** Keeps only live signals on projects this reader can still reach. */
async function reachable(
  db: Firestore,
  grant: ActorGrant,
  signals: readonly StoredSignal[],
  now: Date,
): Promise<RecordSignal[]> {
  const live = signals.filter(
    (signal) => signal.expiresAt.toMillis() > now.getTime(),
  );
  const ids = [...new Set(live.map((signal) => signal.projectId))];
  const snaps = ids.length
    ? await db.getAll(...ids.map((id) => projectRef(db, id)))
    : [];
  const open = new Set<string>();
  for (const snap of snaps) {
    const project = snap.exists
      ? recordProjectSchema.safeParse(snap.data()).data
      : undefined;
    if (!project) {
      continue;
    }
    try {
      authorize(grant, project, "read");
      open.add(project.id);
    } catch {
      // Left the project, or the key no longer reaches it: the news is gone too.
    }
  }
  // News sent to "any of a person's agents" still never tells an agent about its own move.
  const self = recipientOf(grant.actor);
  return live
    .filter((signal) => open.has(signal.projectId))
    .filter((signal) => recipientOf(signal.by) !== self)
    .map(({ seq, expiresAt: _, ...signal }) => ({
      ...signal,
      cursor: cursorOf(seq),
    }));
}

/** Resolves with the first non-empty snapshot, or empty when time runs out. */
function firstNews(ref: Query, waitMs: number): Promise<StoredSignal[]> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (docs: StoredSignal[]) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      stop();
      resolve(docs);
    };
    const timer = setTimeout(() => finish([]), waitMs);
    const stop = ref.onSnapshot(
      (snap) => {
        const committed = stored(snap.docs);
        if (committed.length) {
          finish(committed);
        }
      },
      () => finish([]),
    );
  });
}

/**
 * What changed for this reader after `since`. Without `since` it starts from
 * now: what's already waiting is the inbox's job. With `waitSeconds` it holds
 * the request open on a live query until something arrives or time runs out.
 */
export async function readSignals(
  db: Firestore,
  grant: ActorGrant,
  input: { readonly since?: string; readonly waitSeconds: number },
  now: Date,
): Promise<SignalsResponse> {
  if (listeningAs(grant).length === 0) {
    return { signals: [], cursor: cursorOf(Timestamp.fromDate(now)) };
  }
  const since = input.since ? stampOf(input.since) : Timestamp.fromDate(now);
  const ref = query(db, grant, since);
  let docs = stored((await ref.get()).docs);
  const deadline = Date.now() + input.waitSeconds * 1000;
  let cursor = since;
  while (true) {
    const signals = await reachable(db, grant, docs, now);
    cursor = docs.at(-1)?.seq ?? cursor;
    // News the reader can't see (a project it left) still moves its cursor.
    if (signals.length || Date.now() >= deadline) {
      return { signals, cursor: cursorOf(cursor) };
    }
    docs = await firstNews(query(db, grant, cursor), deadline - Date.now());
    if (docs.length === 0) {
      return { signals: [], cursor: cursorOf(cursor) };
    }
  }
}
