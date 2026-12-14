import {
  agentKeySchema,
  HANDOFF_LIMITS,
  handoffSchema,
  handoffView,
  recordProjectSchema,
  type Handoff,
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
import { authorize, RecordRuleBroken, type ActorGrant } from "./core";
import {
  afterKeyRevoked,
  afterLeaving,
  moveHandoff,
  planHandoff,
  withoutMover,
} from "./handoffs";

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
): Promise<HandoffView> {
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
      return handoffView(handoffSchema.parse(existing.data()));
    }
    if (open.docs.length >= HANDOFF_LIMITS.openPerProject) {
      throw new RecordRuleBroken(
        "conflict",
        `A project holds at most ${HANDOFF_LIMITS.openPerProject} open handoffs; finish some first`,
      );
    }
    tx.create(ref, planned);
    return handoffView(planned);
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
): Promise<HandoffView> {
  return db.runTransaction(async (tx) => {
    const project = await loadProjectIn(db, tx, projectId);
    authorize(grant, project, "record");
    const snap = await tx.get(handoffs(db).doc(id));
    const handoff = snap.exists
      ? handoffSchema.safeParse(snap.data()).data
      : undefined;
    if (!handoff || handoff.projectId !== projectId) {
      throw new RecordRuleBroken("not-found", "That handoff is unavailable");
    }
    const moved = moveHandoff(handoff, grant.actor, update, now);
    if (moved !== handoff) {
      tx.set(snap.ref, moved);
    }
    return handoffView(moved);
  });
}

/** A Project's handoffs, open ones first, newest first within each. */
export async function listProjectHandoffs(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  options: { openOnly: boolean },
): Promise<HandoffView[]> {
  const snap = await projectRef(db, projectId).get();
  if (!snap.exists) {
    throw new RecordRuleBroken("not-found", "Project is unavailable");
  }
  authorize(grant, recordProjectSchema.parse(snap.data()), "read");
  let query = handoffs(db).where("projectId", "==", projectId);
  if (options.openOnly) {
    query = query.where("open", "==", true);
  }
  return parsed(await query.limit(500).get())
    .map(({ handoff }) => handoff)
    .sort(
      (a, b) =>
        Number(b.open) - Number(a.open) ||
        b.createdAt.localeCompare(a.createdAt),
    )
    .slice(0, 200)
    .map(handoffView);
}

export type WaitingHandoff = HandoffView & { readonly projectName: string };

export interface Waiting {
  /** What waits on this caller, oldest first. */
  readonly waiting: readonly WaitingHandoff[];
  /** How many wait on this caller, per Project id. */
  readonly counts: Readonly<Record<string, number>>;
  readonly total: number;
  /** Open handoffs this caller asked for, oldest first. */
  readonly asked: readonly WaitingHandoff[];
}

/**
 * What waits on a caller. For a person: every open handoff handed to them,
 * and every one that needs a person they stand behind. For an agent key:
 * open work handed to that key that it can act on now. Only Projects the
 * caller still reaches count.
 */
export async function readWaiting(
  db: Firestore,
  grant: ActorGrant,
): Promise<Waiting> {
  const actor = grant.actor;
  if (actor.kind !== "person" && actor.kind !== "agent") {
    return { waiting: [], counts: {}, total: 0, asked: [] };
  }
  const mine = actor.kind === "person" ? `p:${actor.id}` : `a:${actor.keyId}`;
  const [waitingSnap, askedSnap] = await Promise.all([
    actor.kind === "person"
      ? handoffs(db)
          .where("waitingOn", "array-contains", actor.id)
          .limit(500)
          .get()
      : handoffs(db)
          .where("assignee", "==", mine)
          .where("open", "==", true)
          .limit(500)
          .get(),
    handoffs(db)
      .where("asker", "==", mine)
      .where("open", "==", true)
      .limit(500)
      .get(),
  ]);
  const waitingRaw = parsed(waitingSnap)
    .map(({ handoff }) => handoff)
    .filter(
      (h) =>
        h.open && (actor.kind === "person" || h.state !== "input-required"),
    );
  const askedRaw = parsed(askedSnap).map(({ handoff }) => handoff);
  const projectIds = [
    ...new Set([...waitingRaw, ...askedRaw].map((h) => h.projectId)),
  ];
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
  const shown = (list: readonly Handoff[]): WaitingHandoff[] =>
    list
      .filter((h) => names.has(h.projectId))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((h) => ({
        ...handoffView(h),
        projectName: names.get(h.projectId) ?? "",
      }));
  const waiting = shown(waitingRaw);
  const counts: Record<string, number> = {};
  for (const h of waiting) {
    counts[h.projectId] = (counts[h.projectId] ?? 0) + 1;
  }
  return { waiting, counts, total: waiting.length, asked: shown(askedRaw) };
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

/** A revoked key's open work goes to the person who held it. */
export async function handBackRevokedKey(
  db: Firestore,
  keyId: string,
  now: Date,
): Promise<number> {
  const open = parsed(
    await handoffs(db)
      .where("assignee", "==", `a:${keyId}`)
      .where("open", "==", true)
      .limit(500)
      .get(),
  );
  let changed = 0;
  for (const { ref, handoff } of open) {
    const next = afterKeyRevoked(handoff, keyId, now);
    if (next) {
      await ref.set(next);
      changed += 1;
    }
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
