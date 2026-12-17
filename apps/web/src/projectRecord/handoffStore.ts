import {
  agentKeySchema,
  HANDOFF_LIMITS,
  handoffSchema,
  handoffView,
  recordProjectSchema,
  type Actor,
  type Handoff,
  type HandoffAnswer,
  type HandoffCreate,
  type HandoffParty,
  type HandoffUpdate,
  type HandoffView,
  type RecordProject,
} from "@buffalo/schema";
import type {
  DocumentSnapshot,
  Firestore,
  QuerySnapshot,
  Transaction,
} from "firebase-admin/firestore";

import { projectRef, RECORD_COLLECTIONS } from "./collectionsStore";
import type { People } from "./contracts";
import { authorize, RecordRuleBroken, type ActorGrant } from "./core";
import {
  actsFor,
  afterKeyRevoked,
  asksFor,
  afterLeaving,
  answerConsent,
  moveHandoff,
  nextFor,
  planHandoff,
  withoutMover,
  type HandoffTurn,
} from "./handoffs";
import { readPeople } from "./people";

import { getSiteUrl } from "@/utils/env";

/**
 * The people a handoff's readers may see named: never the account a handle
 * named (12/17), so who asked can't tell whether it exists.
 */
function namesFor(handoff: Pick<Handoff, "involved" | "to">): string[] {
  const outside = handoff.to.kind === "outside" ? handoff.to.personId : null;
  return handoff.involved.filter((uid) => uid !== outside);
}

/** The short page where a person reads a handoff and approves its step. */
export function handoffLink(id: string): string {
  return `${getSiteUrl().replace(/\/+$/u, "")}/h/${id}`;
}

/** A handoff as one caller reads it: its link, whose move it is and what to call next. */
export type HandoffRead = HandoffView & {
  readonly projectName: string;
  readonly link: string;
  readonly turn: HandoffTurn;
  readonly next: string;
};

function readFor(
  handoff: Handoff,
  viewer: Actor,
  projectName: string,
): HandoffRead {
  const link = handoffLink(handoff.id);
  return {
    ...handoffView(handoff),
    projectName,
    link,
    ...nextFor(handoff, viewer, link),
  };
}

/** Handoffs live top-level, one document each, named by their Project. */
function handoffs(db: Firestore) {
  return db.collection(RECORD_COLLECTIONS.handoffs);
}

function parsed(snap: QuerySnapshot | { docs: DocumentSnapshot[] }) {
  return snap.docs.flatMap((doc) => {
    const handoff = handoffSchema.safeParse(doc.data());
    return handoff.success ? [{ ref: doc.ref, handoff: handoff.data }] : [];
  });
}

async function loadProjectIn(
  db: Firestore,
  tx: Transaction,
  projectId: string,
): Promise<RecordProject> {
  const snap = await tx.get(projectRef(db, projectId));
  if (!snap.exists) {
    throw new RecordRuleBroken("not-found", "Project is unavailable");
  }
  return recordProjectSchema.parse(snap.data());
}

/** Who it is handed to must be on the Project and able to work on it. */
async function resolveAssignee(
  db: Firestore,
  tx: Transaction,
  project: RecordProject,
  to: HandoffCreate["to"],
): Promise<HandoffParty> {
  const canWork = (uid: string) =>
    Object.hasOwn(project.members, uid) && project.members[uid] !== "viewer";
  if (to.kind === "person") {
    if (!canWork(to.id)) {
      throw new RecordRuleBroken(
        "invalid",
        "Hand it to an owner or contributor on this project",
      );
    }
    return { kind: "person", id: to.id };
  }
  const snap = await tx.get(
    db.collection(RECORD_COLLECTIONS.agentKeys).doc(to.keyId),
  );
  const key = snap.exists ? agentKeySchema.safeParse(snap.data()).data : null;
  if (
    !key ||
    key.revokedAt ||
    !canWork(key.holderId) ||
    !key.scopes.includes("record") ||
    (key.projectIds !== null && !key.projectIds.includes(project.id))
  ) {
    throw new RecordRuleBroken(
      "invalid",
      "Hand it to an agent whose key reaches this project and can record",
    );
  }
  return {
    kind: "agent",
    keyId: key.id,
    holderId: key.holderId,
    label: key.label,
  };
}

/** Hand off work on a Project. Sending the same clientId again returns the first. */
export async function createHandoff(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  create: HandoffCreate,
  now: Date,
): Promise<HandoffRead> {
  return db.runTransaction(async (tx) => {
    const project = await loadProjectIn(db, tx, projectId);
    authorize(grant, project, "record");
    const to = await resolveAssignee(db, tx, project, create.to);
    const planned = planHandoff({ projectId, grant, create, to, now });
    const ref = handoffs(db).doc(planned.id);
    const [existing, open] = await Promise.all([
      tx.get(ref),
      tx.get(
        handoffs(db)
          .where("projectId", "==", projectId)
          .where("open", "==", true)
          .select("id")
          .limit(HANDOFF_LIMITS.openPerProject),
      ),
    ]);
    if (existing.exists) {
      return readFor(
        handoffSchema.parse(existing.data()),
        grant.actor,
        project.name,
      );
    }
    if (open.docs.length >= HANDOFF_LIMITS.openPerProject) {
      throw new RecordRuleBroken(
        "conflict",
        `A project holds at most ${HANDOFF_LIMITS.openPerProject} open handoffs; finish some first`,
      );
    }
    tx.create(ref, planned);
    return readFor(planned, grant.actor, project.name);
  });
}

/** Move a handoff's state, with a message and links to what was made. */
export async function updateHandoff(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  id: string,
  update: HandoffUpdate,
  now: Date,
): Promise<HandoffRead> {
  return db.runTransaction(async (tx) => {
    const project = await loadProjectIn(db, tx, projectId);
    authorize(grant, project, "record");
    const snap = await tx.get(handoffs(db).doc(id));
    const handoff = snap.exists
      ? handoffSchema.safeParse(snap.data()).data
      : undefined;
    if (!handoff || handoff.projectId !== projectId) {
      throw new RecordRuleBroken(
        "not-found",
        "That handoff is unavailable. List this project's with buffalo.handoffs { projectId }",
      );
    }
    const moved = moveHandoff(handoff, grant.actor, update, now);
    if (moved !== handoff) {
      tx.set(snap.ref, moved);
    }
    return readFor(moved, grant.actor, project.name);
  });
}

/** One handoff by its id, for anyone who can read its Project. */
export async function readHandoff(
  db: Firestore,
  grant: ActorGrant,
  id: string,
): Promise<
  HandoffRead & {
    readonly canApprove: boolean;
    readonly people: Awaited<ReturnType<typeof readPeople>>;
  }
> {
  const snap = await handoffs(db).doc(id).get();
  const handoff = snap.exists
    ? handoffSchema.safeParse(snap.data()).data
    : undefined;
  if (!handoff) {
    throw new RecordRuleBroken("not-found", "That handoff is unavailable");
  }
  const projectSnap = await projectRef(db, handoff.projectId).get();
  if (!projectSnap.exists) {
    throw new RecordRuleBroken("not-found", "That handoff is unavailable");
  }
  const project = recordProjectSchema.parse(projectSnap.data());
  authorize(grant, project, "read");
  const actor = grant.actor;
  return {
    ...readFor(handoff, actor, project.name),
    canApprove:
      actor.kind === "person" &&
      handoff.open &&
      handoff.consent?.status === "pending" &&
      handoff.holders.includes(actor.id),
    people: await readPeople(namesFor(handoff)),
  };
}

/** A signed-in person approves or declines the step a handoff waits on. */
export async function answerHandoff(
  db: Firestore,
  grant: ActorGrant,
  id: string,
  answer: HandoffAnswer,
  now: Date,
): Promise<HandoffRead> {
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(handoffs(db).doc(id));
    const handoff = snap.exists
      ? handoffSchema.safeParse(snap.data()).data
      : undefined;
    if (!handoff) {
      throw new RecordRuleBroken("not-found", "That handoff is unavailable");
    }
    const project = await loadProjectIn(db, tx, handoff.projectId);
    authorize(grant, project, "record");
    const answered = answerConsent(handoff, grant.actor, answer, now);
    tx.set(snap.ref, answered);
    return readFor(answered, grant.actor, project.name);
  });
}

/** Someone a handoff can go to on a Project: a person, or an agent key that reaches it. */
export type HandoffTarget =
  | {
      readonly to: { readonly kind: "person"; readonly id: string };
      readonly name: string;
      readonly role: "owner" | "contributor";
      readonly you: boolean;
    }
  | {
      readonly to: { readonly kind: "agent"; readonly keyId: string };
      readonly name: string;
      /** Whose agent it is. */
      readonly holder: string;
      readonly holderId: string;
      readonly you: boolean;
      readonly lastUsedAt: string | null;
    };

/**
 * Who a caller can hand work to on a Project: its owners and contributors,
 * and every live key of theirs that reaches it and can record. Names only,
 * never an email. The caller itself is marked `you`.
 */
export async function readHandoffTargets(
  db: Firestore,
  grant: ActorGrant,
  project: RecordProject,
): Promise<HandoffTarget[]> {
  const workers = Object.keys(project.members)
    .filter((uid) => project.members[uid] !== "viewer")
    .sort();
  if (!workers.length) {
    return [];
  }
  const [people, keys] = await Promise.all([
    readPeople(workers),
    db
      .collection(RECORD_COLLECTIONS.agentKeys)
      .where("holderId", "in", workers.slice(0, 30))
      .limit(300)
      .get(),
  ]);
  const actor = grant.actor;
  const targets: HandoffTarget[] = workers.map((uid) => ({
    to: { kind: "person", id: uid },
    name: people[uid]?.name ?? "Someone",
    role: project.members[uid] === "owner" ? "owner" : "contributor",
    you: actor.kind === "person" && actor.id === uid,
  }));
  const agents = keys.docs
    .flatMap((doc) => {
      const key = agentKeySchema.safeParse(doc.data()).data;
      return key &&
        !key.revokedAt &&
        key.scopes.includes("record") &&
        (key.projectIds === null || key.projectIds.includes(project.id))
        ? [key]
        : [];
    })
    .sort((a, b) =>
      (b.lastUsedAt ?? b.createdAt).localeCompare(a.lastUsedAt ?? a.createdAt),
    );
  for (const key of agents) {
    targets.push({
      to: { kind: "agent", keyId: key.id },
      name: key.label,
      holder: people[key.holderId]?.name ?? "Someone",
      holderId: key.holderId,
      you: actor.kind === "agent" && actor.keyId === key.id,
      lastUsedAt: key.lastUsedAt,
    });
  }
  return targets;
}

/**
 * A Project's handoffs, open ones first, newest first within each, and who
 * the caller can hand work to there.
 */
export async function listProjectHandoffs(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  options: { openOnly: boolean },
): Promise<{
  handoffs: HandoffRead[];
  canHandTo: HandoffTarget[];
  people: People;
}> {
  const snap = await projectRef(db, projectId).get();
  if (!snap.exists) {
    throw new RecordRuleBroken("not-found", "Project is unavailable");
  }
  const project = recordProjectSchema.parse(snap.data());
  authorize(grant, project, "read");
  const ofProject = handoffs(db).where("projectId", "==", projectId);
  // Open ones are read on their own (a project holds at most 200), so a long
  // finished history never crowds them out; finished ones are a sample.
  const [openSnap, allSnap, canHandTo] = await Promise.all([
    ofProject
      .where("open", "==", true)
      .limit(HANDOFF_LIMITS.openPerProject)
      .get(),
    options.openOnly ? null : ofProject.limit(500).get(),
    readHandoffTargets(db, grant, project),
  ]);
  const byId = new Map<string, Handoff>();
  for (const snap of [openSnap, allSnap]) {
    for (const { handoff } of snap ? parsed(snap) : []) {
      byId.set(handoff.id, handoff);
    }
  }
  const listed = [...byId.values()]
    .sort(
      (a, b) =>
        Number(b.open) - Number(a.open) ||
        b.createdAt.localeCompare(a.createdAt),
    )
    .slice(0, 200);
  return {
    handoffs: listed.map((handoff) =>
      readFor(handoff, grant.actor, project.name),
    ),
    canHandTo,
    people: await peopleIn(listed),
  };
}

export type WaitingHandoff = HandoffRead;

export interface Waiting {
  /** Your move now, oldest first. */
  readonly waiting: readonly HandoffRead[];
  /** How many are your move, per Project id. */
  readonly counts: Readonly<Record<string, number>>;
  readonly total: number;
  /** Open handoffs you asked for that are someone else's move, oldest first. */
  readonly asked: readonly HandoffRead[];
  /**
   * For an agent: what waits on the person who holds its key (work handed
   * to them, approvals and questions), on Projects this key reaches.
   */
  readonly forYourPerson: readonly HandoffRead[];
  /** With `since`: every handoff of yours that changed after it, finished ones too. */
  readonly changed: readonly HandoffRead[] | null;
  /** Pass as `since` next time to get only what changed. */
  readonly cursor: string;
  /** Names for the people these handoffs mention, by uid: who asked, who has it, who moved it. */
  readonly people: People;
}

/** Names for every person a list of handoffs mentions, read once. */
function peopleIn(
  handoffs: Iterable<Pick<Handoff, "involved" | "to">>,
): Promise<People> {
  return readPeople([...handoffs].flatMap(namesFor));
}

/** A cursor never passes a minute before now, so a late commit is never skipped. */
const CURSOR_LAG_MS = 60_000;

/**
 * What waits on a caller, and with `since`, what changed. A person's move:
 * open work handed to them, and every approval or question that needs a
 * person they stand behind. An agent's move: work handed to its key that it
 * can act on now, and questions on what it asked. Only Projects the caller
 * still reaches count.
 */
export async function readWaiting(
  db: Firestore,
  grant: ActorGrant,
  options: { since?: string | null; now?: Date } = {},
): Promise<Waiting> {
  const now = options.now ?? new Date();
  const cursor = new Date(now.getTime() - CURSOR_LAG_MS).toISOString();
  const actor = grant.actor;
  if (actor.kind !== "person" && actor.kind !== "agent") {
    return {
      waiting: [],
      counts: {},
      total: 0,
      asked: [],
      forYourPerson: [],
      changed: options.since ? [] : null,
      cursor,
      people: {},
    };
  }
  const mine = actor.kind === "person" ? `p:${actor.id}` : `a:${actor.keyId}`;
  const holder = actor.kind === "person" ? actor.id : actor.holderId;
  const [personSnap, assignedSnap, askedSnap, involvedSnap] = await Promise.all(
    [
      handoffs(db)
        .where("waitingOn", "array-contains", holder)
        .limit(500)
        .get(),
      actor.kind === "agent"
        ? handoffs(db).where("assignee", "==", mine).limit(500).get()
        : null,
      handoffs(db).where("asker", "==", mine).limit(500).get(),
      options.since && actor.kind === "person"
        ? handoffs(db)
            .where("involved", "array-contains", holder)
            .limit(500)
            .get()
        : null,
    ],
  );
  const byId = new Map<string, Handoff>();
  for (const snap of [personSnap, assignedSnap, askedSnap, involvedSnap]) {
    for (const { handoff } of snap ? parsed(snap) : []) {
      byId.set(handoff.id, handoff);
    }
  }
  const projectIds = [...new Set([...byId.values()].map((h) => h.projectId))];
  const projects = projectIds.length
    ? await db.getAll(...projectIds.map((id) => projectRef(db, id)))
    : [];
  const names = new Map<string, string>();
  for (const snap of projects) {
    const project = snap.exists
      ? recordProjectSchema.safeParse(snap.data()).data
      : undefined;
    if (!project) {
      continue;
    }
    try {
      authorize(grant, project, "read");
      names.set(project.id, project.name);
    } catch (error) {
      if (!(error instanceof RecordRuleBroken)) {
        throw error;
      }
    }
  }
  const reads = [...byId.values()]
    .filter((h) => names.has(h.projectId))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((h) => ({
      handoff: h,
      read: readFor(h, actor, names.get(h.projectId) ?? ""),
    }));
  const party = (h: Handoff) => asksFor(actor, h) || actsFor(actor, h.to);
  const waiting = reads
    .filter(({ read }) => read.turn === "yours")
    .map(({ read }) => read);
  const asked = reads
    .filter(
      ({ handoff, read }) =>
        handoff.open && handoff.asker === mine && read.turn !== "yours",
    )
    .map(({ read }) => read);
  const forYourPerson =
    actor.kind === "agent"
      ? reads
          .filter(
            ({ handoff, read }) =>
              handoff.open &&
              handoff.waitingOn.includes(holder) &&
              read.turn !== "yours",
          )
          .map(({ handoff }) =>
            readFor(
              handoff,
              { kind: "person", id: holder },
              names.get(handoff.projectId) ?? "",
            ),
          )
      : [];
  const since = options.since;
  const changed = since
    ? reads
        .filter(
          ({ handoff }) =>
            handoff.updatedAt > since &&
            (party(handoff) ||
              (actor.kind === "person" && handoff.involved.includes(holder))),
        )
        .sort((a, b) => a.handoff.updatedAt.localeCompare(b.handoff.updatedAt))
        .map(({ read }) => read)
    : null;
  const counts: Record<string, number> = {};
  for (const h of waiting) {
    counts[h.projectId] = (counts[h.projectId] ?? 0) + 1;
  }
  return {
    waiting,
    counts,
    total: waiting.length,
    asked,
    forYourPerson,
    changed,
    cursor,
    people: await peopleIn(reads.map(({ handoff }) => handoff)),
  };
}

/**
 * Read inside a transaction before any write: the Project's open handoffs,
 * for `writeLeavingHandoffs` once membership changes.
 */
export async function readOpenHandoffs(
  db: Firestore,
  tx: Transaction,
  projectId: string,
) {
  return parsed(
    await tx.get(
      handoffs(db)
        .where("projectId", "==", projectId)
        .where("open", "==", true)
        .limit(HANDOFF_LIMITS.openPerProject * 2),
    ),
  );
}

/** Hands back or cancels what waited on each person who left. */
export function writeLeavingHandoffs(
  tx: Transaction,
  open: Awaited<ReturnType<typeof readOpenHandoffs>>,
  gone: readonly string[],
  members: RecordProject["members"],
  now: Date,
): number {
  let changed = 0;
  for (const { ref, handoff } of open) {
    let next: Handoff = handoff;
    for (const uid of gone) {
      next = afterLeaving(next, uid, members, now) ?? next;
    }
    if (next !== handoff) {
      tx.set(ref, next);
      changed += 1;
    }
  }
  return changed;
}

/**
 * A revoked key's open work goes to the person who held it. Each one is
 * read again in its own transaction, so a handoff moved or deleted since
 * the query is never overwritten or brought back.
 */
export async function handBackRevokedKey(
  db: Firestore,
  keyId: string,
  now: Date,
): Promise<number> {
  const open = await handoffs(db)
    .where("assignee", "==", `a:${keyId}`)
    .where("open", "==", true)
    .limit(500)
    .get();
  let changed = 0;
  for (const doc of open.docs) {
    const moved = await db.runTransaction(async (tx) => {
      const snap = await tx.get(doc.ref);
      const handoff = snap.exists
        ? handoffSchema.safeParse(snap.data()).data
        : undefined;
      const next = handoff ? afterKeyRevoked(handoff, keyId, now) : null;
      if (next) {
        tx.set(doc.ref, next);
      }
      return next !== null;
    });
    changed += Number(moved);
  }
  return changed;
}

/**
 * When an account is deleted: every handoff it asked for or was handed is
 * deleted, and its moves on anyone else's are kept without it. Run after it
 * has left its Projects, so open work was already handed on.
 */
export async function forgetHandoffsOf(
  db: Firestore,
  uid: string,
): Promise<number> {
  const named = parsed(
    await handoffs(db).where("involved", "array-contains", uid).get(),
  );
  let deleted = 0;
  for (let i = 0; i < named.length; i += 400) {
    const batch = db.batch();
    for (const { ref, handoff } of named.slice(i, i + 400)) {
      if (handoff.holders.includes(uid)) {
        batch.delete(ref);
        deleted += 1;
      } else {
        batch.set(ref, withoutMover(handoff, uid));
      }
    }
    await batch.commit();
  }
  return deleted;
}
