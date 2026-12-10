import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";

import {
  EVENT_KIND_RULES,
  agentKeySchema,
  recordRunSchema,
  recordEventSchema,
  recordLoopSchema,
  recordProjectSchema,
  recordSourceSchema,
  type Actor,
  type AgentKey,
  type AgentSkill,
  type Assignee,
  type EventInput,
  type LoopAction,
  type RecordEvent,
  type RecordLoop,
  type RecordProject,
  type RecordRun,
  type RecordSource,
  type RunInput,
  type SourceKind,
  boundariesFor,
  recordStageSchema,
  requestDataSchema,
  type BriefOp,
  checkDataSchema,
  changesCursorOf,
  recordChangeOf,
  type ChangesResponse,
} from "@buffalo/schema";
import type {
  DocumentReference,
  Firestore,
  Transaction,
} from "firebase-admin/firestore";
import { z } from "zod";

import { child, projectRef, RECORD_COLLECTIONS } from "./collectionsStore";
import { trendSchema } from "./contracts";
import {
  accountKeyId,
  applyBriefOp,
  assignLoop,
  authorize,
  authorizeLoopAction,
  changeMembers,
  claimLoop,
  trendWith,
  type TrendDay,
  closeLoop,
  contentHash,
  foldState,
  holderOf,
  planEvent,
  projectRecordEnabledFor,
  RecordRuleBroken,
  releaseLoop,
  sha256,
  sourceKey,
  storedEventId,
  withoutPerson,
  type ActorGrant,
  type ProjectState,
  type ClosedLoop,
} from "./core";
import {
  deleteProjectSignals,
  signalBriefChanged,
  signalChanged,
  signalOpened,
  signalProjectNews,
  signalProposed,
  signalQuiet,
} from "./signalStore";

export { child, projectRef, RECORD_COLLECTIONS };

/** What a teammate's agent hears as shipped. */
const SHIP_KINDS: ReadonlySet<RecordEvent["kind"]> = new Set([
  "commit",
  "deploy",
  "release",
]);

/** A real check's result; a simulated one is an opinion and never news. */
function checkResultOf(
  event: Pick<RecordEvent, "data">,
): "pass" | "warn" | "fail" | null {
  const parsed = checkDataSchema.safeParse(event.data);
  return parsed.success && !parsed.data.simulated ? parsed.data.result : null;
}

/**
 * What runs once an item is closed and committed (afterClose.ts registers it
 * at startup through installLoopFollowUps). Closing can hand a pipeline its
 * next hop, which writes here again, so this module takes the follow-ups
 * instead of importing them.
 */
type LoopFollowUp = (db: Firestore, closed: ClosedLoop) => Promise<void>;
let loopFollowUp: LoopFollowUp | null = null;

export function setLoopFollowUp(followUp: LoopFollowUp): void {
  loopFollowUp = followUp;
}

async function afterLoopClosed(db: Firestore, closed: ClosedLoop) {
  if (!loopFollowUp) {
    console.warn(
      "[project-record] a loop closed before its follow-ups were installed",
    );
    return;
  }
  await loopFollowUp(db, closed);
}

const STATE_FRESH_MS = 5 * 60_000;
/** Bump when foldState changes meaning, so cached states from before a deploy refold. */
const FOLD_VERSION = 10;
const RECENT_EVENTS = 200;

/** Reads a project, inside `tx` when one is given. (No duck-typing: the app's
 * Firestore is a lazy proxy that answers no `in` checks.) */
export async function loadProject(
  db: Firestore,
  projectId: string,
  tx?: Transaction,
): Promise<RecordProject> {
  const ref = projectRef(db, projectId);
  const snap = tx ? await tx.get(ref) : await ref.get();
  if (!snap.exists) {
    throw new RecordRuleBroken("not-found", "Project is unavailable");
  }
  return recordProjectSchema.parse(snap.data());
}

export async function createProject(
  db: Firestore,
  grant: ActorGrant,
  input: {
    name: string;
    line: string;
    status: RecordProject["status"];
    /** A stable id (an import's legacy id): creating it twice returns the first. */
    id?: string;
    /** A caller's own id, scoped to its holder so nobody can claim another's. */
    clientId?: string;
  },
  now: Date,
): Promise<RecordProject> {
  if (grant.scopes !== "person" && !grant.scopes.includes("manage")) {
    throw new RecordRuleBroken("forbidden", "This key cannot create projects");
  }
  const stableId =
    input.id ??
    (input.clientId
      ? `p${sha256(`${grant.principalId}\n${input.clientId}`).slice(0, 31)}`
      : undefined);
  if (stableId) {
    const existing = await projectRef(db, stableId).get();
    if (existing.exists) {
      const project = recordProjectSchema.parse(existing.data());
      authorize(grant, project, "read");
      return project;
    }
  }
  const project: RecordProject = recordProjectSchema.parse({
    id: stableId ?? randomUUID().replace(/-/gu, ""),
    name: input.name,
    line: input.line,
    status: input.status,
    visibility: "private",
    members: { [grant.principalId]: "owner" },
    memberIds: [grant.principalId],
    createdAt: now.toISOString(),
    createdBy: grant.actor,
    updatedAt: now.toISOString(),
    revision: 1,
  });
  await projectRef(db, project.id).create(project);
  return project;
}

export async function updateProject(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  patch: {
    expectedRevision: number;
    name?: string;
    line?: string;
    status?: RecordProject["status"];
    visibility?: RecordProject["visibility"];
    groups?: RecordProject["groups"];
    shareOutcomes?: boolean;
  },
  now: Date,
): Promise<RecordProject> {
  return db.runTransaction(async (tx) => {
    const project = await loadProject(db, projectId, tx);
    authorize(
      grant,
      project,
      // Sharing outside the project, even without names, is a person's call.
      patch.visibility !== undefined || patch.shareOutcomes !== undefined
        ? "publish"
        : "manage",
    );
    // Pausing or archiving changes what agents may touch: a person's call.
    if (patch.status !== undefined && grant.actor.kind === "agent") {
      throw new RecordRuleBroken(
        "forbidden",
        "Only a person changes a project's status; ask with a question",
      );
    }
    if (project.revision !== patch.expectedRevision) {
      throw new RecordRuleBroken(
        "conflict",
        "The project changed; read it again",
      );
    }
    const { expectedRevision: _, ...fields } = patch;
    const next = recordProjectSchema.parse({
      ...project,
      ...Object.fromEntries(
        Object.entries(fields).filter(([, v]) => v !== undefined),
      ),
      updatedAt: now.toISOString(),
      revision: project.revision + 1,
    });
    tx.set(projectRef(db, projectId), next);
    writeInternalEvent(
      tx,
      db,
      project.id,
      grant.actor,
      now,
      "project",
      `Updated ${Object.keys(fields).join(", ")}`,
      `rev${next.revision}`,
    );
    return next;
  });
}

export async function changeProjectMembers(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  change: { add?: Record<string, "owner" | "viewer">; remove?: string[] },
  now: Date,
): Promise<RecordProject> {
  return db.runTransaction(async (tx) => {
    const project = await loadProject(db, projectId, tx);
    authorize(grant, project, "members");
    const members = changeMembers(project, change);
    // What was handed to someone who left stops reaching them.
    const gone = Object.keys(project.members).filter((uid) => !members[uid]);
    const handed = await Promise.all(
      gone.map((uid) =>
        tx.get(
          db
            .collection(RECORD_COLLECTIONS.inbox)
            .where("projectId", "==", projectId)
            .where("holderId", "==", uid),
        ),
      ),
    );
    for (const doc of handed.flatMap((snap) => snap.docs)) {
      tx.delete(doc.ref);
    }
    const next = recordProjectSchema.parse({
      ...project,
      members,
      memberIds: Object.keys(members),
      updatedAt: now.toISOString(),
      revision: project.revision + 1,
    });
    tx.set(projectRef(db, projectId), next);
    writeInternalEvent(
      tx,
      db,
      projectId,
      grant.actor,
      now,
      "project",
      "Changed who is on this project",
      `rev${next.revision}`,
    );
    return next;
  });
}

export function writeInternalEvent(
  tx: Transaction,
  db: Firestore,
  projectId: string,
  actor: Actor,
  now: Date,
  kind: "project" | "source" | "loop",
  title: string,
  discriminator: string,
  extra: { loopId?: string; sourceId?: string } = {},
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
    loopId: extra.loopId ?? null,
    expiresAt: null,
    published: false,
  };
  tx.set(child(db, projectId, RECORD_COLLECTIONS.events, id), event);
}

export async function attachSource(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  input: {
    kind: SourceKind;
    ref: string;
    label?: string;
    countsPublicly: boolean;
  },
  now: Date,
): Promise<RecordSource> {
  const key = sourceKey(input.kind, input.ref);
  const keyRef = db.collection(RECORD_COLLECTIONS.sourceKeys).doc(sha256(key));
  return db.runTransaction(async (tx) => {
    const project = await loadProject(db, projectId, tx);
    authorize(grant, project, "sources");
    const claimed = await tx.get(keyRef);
    if (claimed.exists) {
      const owner = String(claimed.get("projectId"));
      if (owner === projectId) {
        const existing = await tx.get(
          child(
            db,
            projectId,
            RECORD_COLLECTIONS.sources,
            String(claimed.get("sourceId")),
          ),
        );
        return recordSourceSchema.parse(existing.data());
      }
      // Never reveal another Project's id to someone outside it.
      throw new RecordRuleBroken(
        "taken",
        "That source already belongs to another project",
      );
    }
    const source = recordSourceSchema.parse({
      id: sha256(key).slice(0, 32),
      projectId,
      kind: input.kind,
      key,
      label: input.label?.trim() || input.ref.trim().slice(0, 120),
      url: /^https?:\/\//u.test(input.ref.trim()) ? input.ref.trim() : null,
      countsPublicly: input.countsPublicly,
      attachedBy: grant.actor,
      attachedAt: now.toISOString(),
    });
    tx.create(keyRef, { key, projectId, sourceId: source.id });
    tx.set(child(db, projectId, RECORD_COLLECTIONS.sources, source.id), source);
    writeInternalEvent(
      tx,
      db,
      projectId,
      grant.actor,
      now,
      "source",
      `Attached ${source.label}`,
      `attach:${source.id}:${now.getTime()}`,
      { sourceId: source.id },
    );
    return source;
  });
}

export async function detachSource(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  sourceId: string,
  now: Date,
): Promise<void> {
  await db.runTransaction(async (tx) => {
    const project = await loadProject(db, projectId, tx);
    authorize(grant, project, "sources");
    const ref = child(db, projectId, RECORD_COLLECTIONS.sources, sourceId);
    const snap = await tx.get(ref);
    if (!snap.exists) {
      return;
    }
    const source = recordSourceSchema.parse(snap.data());
    tx.delete(
      db.collection(RECORD_COLLECTIONS.sourceKeys).doc(sha256(source.key)),
    );
    tx.delete(ref);
    writeInternalEvent(
      tx,
      db,
      projectId,
      grant.actor,
      now,
      "source",
      `Detached ${source.label}`,
      `detach:${sourceId}:${now.getTime()}`,
      { sourceId },
    );
  });
}

export interface RecordResult {
  readonly id: string;
  readonly clientId: string;
  readonly outcome: "recorded" | "duplicate";
  readonly loopId: string | null;
}

/**
 * Append events in one transaction. A retry with the same clientId and the
 * same content is a no-op; the same clientId with different content is a
 * conflict. Loops open and close atomically with the events that cause them.
 */
export async function recordEvents(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  inputs: readonly EventInput[],
  now: Date,
  /** `history`: moving old events in (a migration), which is never news. */
  options: { readonly history?: boolean } = {},
): Promise<RecordResult[]> {
  if (inputs.length === 0) {
    return [];
  }
  const seen = new Set<string>();
  for (const input of inputs) {
    if (seen.has(input.clientId)) {
      throw new RecordRuleBroken(
        "invalid",
        "Each event in a write needs its own clientId",
      );
    }
    seen.add(input.clientId);
  }
  // Items this write closed, for what follows a close once it's committed.
  let closed: RecordLoop[] = [];
  const results = await db.runTransaction(async (tx) => {
    closed = [];
    const project = await loadProject(db, projectId, tx);
    authorize(grant, project, "record");
    if (project.status === "archived") {
      throw new RecordRuleBroken("conflict", "This project is archived");
    }
    const requests = inputs.filter((input) => input.kind === "request");
    if (requests.length) {
      const boundaries = boundariesFor(
        await stageOf(db, projectId, tx),
        project.status,
        project.brief.boundaries,
      );
      for (const request of requests) {
        const data = requestDataSchema.safeParse(request.data).data;
        if (data && boundaries[data.surface] === "never") {
          throw new RecordRuleBroken(
            "forbidden",
            `Agents never touch ${data.surface} on this project; nothing to ask`,
          );
        }
      }
    }
    const sourceIds = [
      ...new Set(
        inputs.map((i) => i.sourceId).filter((v): v is string => Boolean(v)),
      ),
    ];
    const loopIds = [
      ...new Set(
        inputs.map((i) => i.resolves).filter((v): v is string => Boolean(v)),
      ),
    ];
    const reads: DocumentReference[] = [
      ...sourceIds.map((id) =>
        child(db, projectId, RECORD_COLLECTIONS.sources, id),
      ),
      ...loopIds.map((id) =>
        child(db, projectId, RECORD_COLLECTIONS.loops, id),
      ),
    ];
    const readSnaps = reads.length ? await tx.getAll(...reads) : [];
    const sources = new Map<string, RecordSource>();
    const loops = new Map<string, RecordLoop>();
    for (const snap of readSnaps) {
      if (!snap.exists) {
        continue;
      }
      if (snap.ref.parent.id === RECORD_COLLECTIONS.sources) {
        sources.set(snap.id, recordSourceSchema.parse(snap.data()));
      } else {
        loops.set(snap.id, recordLoopSchema.parse(snap.data()));
      }
    }
    if (loopIds.length) {
      authorize(grant, project, "loops");
    }
    // Look for retries first: a retry of an event that already closed its
    // loop must come back as a duplicate, not as a conflict.
    const ids = inputs.map((input) =>
      storedEventId(projectId, grant.actor, input.clientId),
    );
    const existing = await tx.getAll(
      ...ids.map((id) => child(db, projectId, RECORD_COLLECTIONS.events, id)),
    );
    const fresh = inputs.flatMap((input, index) => {
      const prior = existing[index]!;
      if (!prior.exists) {
        return [input];
      }
      if (prior.get("contentHash") !== contentHash(input)) {
        throw new RecordRuleBroken(
          "conflict",
          `clientId ${input.clientId} was already used for different content`,
        );
      }
      return [];
    });
    const plans = fresh.map((input) =>
      planEvent({
        projectId,
        actor: grant.actor,
        event: input,
        now,
        sources,
        resolvable: input.resolves ? (loops.get(input.resolves) ?? null) : null,
      }),
    );
    const latestRefs = plans
      .filter((p) => p.event.supersedeKey)
      .map((p) =>
        child(
          db,
          projectId,
          RECORD_COLLECTIONS.latest,
          sha256(p.event.supersedeKey!).slice(0, 40),
        ),
      );
    const latestSnaps = latestRefs.length ? await tx.getAll(...latestRefs) : [];
    const latestAt = new Map(
      latestSnaps.map((snap) => [
        snap.id,
        snap.exists ? String(snap.get("at")) : "",
      ]),
    );
    // A check's last result, so a pass turning to fail (and back) is news.
    const latestResult = new Map(
      latestSnaps.map((snap) => [
        snap.id,
        snap.exists ? checkResultOf({ data: snap.get("data") }) : null,
      ]),
    );
    const shipped: RecordEvent[] = [];

    const closing = new Set<string>();
    const recorded = new Map<string, RecordResult>();
    for (const plan of plans) {
      tx.create(
        child(db, projectId, RECORD_COLLECTIONS.events, plan.event.id),
        recordEventSchema.parse(plan.event),
      );
      if (plan.opens) {
        tx.create(
          child(db, projectId, RECORD_COLLECTIONS.loops, plan.opens.id),
          recordLoopSchema.parse(plan.opens),
        );
        if (plan.opens.assignee) {
          if (!project.members[plan.opens.assignee.holderId]) {
            throw new RecordRuleBroken(
              "invalid",
              "Hand work only to someone on the project",
            );
          }
          tx.set(
            inboxRef(db, projectId, plan.opens.id),
            inboxEntry(project, plan.opens, plan.opens.assignee, now),
          );
        }
        signalOpened(tx, db, project, plan.opens, grant.actor, now);
      }
      if (plan.closes) {
        if (closing.has(plan.closes.loopId)) {
          throw new RecordRuleBroken(
            "conflict",
            "Two events in one write close the same loop",
          );
        }
        closing.add(plan.closes.loopId);
        const loop = loops.get(plan.closes.loopId)!;
        // Resolving is closing: the same rule and the same side effects.
        authorizeLoopAction(grant.actor, loop);
        const next = recordLoopSchema.parse(
          closeLoop(loop, grant.actor, now, "done", [plan.event.id]),
        );
        tx.set(child(db, projectId, RECORD_COLLECTIONS.loops, loop.id), next);
        tx.delete(inboxRef(db, projectId, loop.id));
        signalChanged(tx, db, project, loop, next, grant.actor, now);
        closed.push(next);
      }
      if (plan.event.supersedeKey) {
        const ref = child(
          db,
          projectId,
          RECORD_COLLECTIONS.latest,
          sha256(plan.event.supersedeKey).slice(0, 40),
        );
        if ((latestAt.get(ref.id) ?? "") < plan.event.at) {
          const before = latestResult.get(ref.id) ?? null;
          const after = checkResultOf(plan.event);
          if (
            plan.event.kind === "check" &&
            after &&
            before &&
            !options.history
          ) {
            const turned =
              after === "fail" && before !== "fail"
                ? "check-failed"
                : before === "fail" && after === "pass"
                  ? "check-fixed"
                  : null;
            if (turned) {
              signalProjectNews(tx, db, project, {
                kind: turned,
                key: plan.event.id,
                title: plan.event.title,
                by: grant.actor,
                now,
              });
            }
          }
          tx.set(ref, plan.event);
          latestAt.set(ref.id, plan.event.at);
          latestResult.set(ref.id, after);
        }
      }
      if (SHIP_KINDS.has(plan.event.kind) && !options.history) {
        shipped.push(plan.event);
      }
      if (plan.event.kind === "submission" && !options.history) {
        signalProjectNews(tx, db, project, {
          kind: "submitted",
          key: plan.event.id,
          title: plan.event.title,
          by: grant.actor,
          now,
        });
      }
      recorded.set(plan.event.id, {
        id: plan.event.id,
        clientId: "",
        outcome: "recorded",
        loopId: plan.event.loopId,
      });
    }
    // One piece of news per write, however many commits it carried.
    const [first] = shipped;
    if (first) {
      signalProjectNews(tx, db, project, {
        kind: "shipped",
        key: first.id,
        title:
          shipped.length === 1
            ? `Shipped: ${first.title}`
            : `Shipped ${shipped.length} changes: ${first.title}`,
        by: grant.actor,
        now,
      });
    }
    const results: RecordResult[] = inputs.map((input, index) => {
      const id = ids[index]!;
      const prior = existing[index]!;
      return prior.exists
        ? {
            id,
            clientId: input.clientId,
            outcome: "duplicate",
            loopId: (prior.get("loopId") as string | null) ?? null,
          }
        : { ...recorded.get(id)!, clientId: input.clientId };
    });
    return results;
  });
  for (const loop of closed) {
    await afterLoopClosed(db, { grant, projectId, loop, now });
  }
  return results;
}

export async function actOnLoop(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  loopId: string,
  action: LoopAction,
  now: Date,
): Promise<RecordLoop> {
  const next = await actOnLoopOnce(db, grant, projectId, loopId, action, now);
  if (action.action === "close") {
    // What follows a close (a recipe kept, the next hop of a pipeline) runs
    // once it's committed; each follow-up is idempotent and never undoes it.
    await afterLoopClosed(db, { grant, projectId, loop: next, now });
  }
  return next;
}

async function actOnLoopOnce(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  loopId: string,
  action: LoopAction,
  now: Date,
): Promise<RecordLoop> {
  return db.runTransaction(async (tx) => {
    const project = await loadProject(db, projectId, tx);
    authorize(grant, project, "loops");
    const ref = child(db, projectId, RECORD_COLLECTIONS.loops, loopId);
    const snap = await tx.get(ref);
    if (!snap.exists) {
      throw new RecordRuleBroken("not-found", "That loop is unavailable");
    }
    const loop = recordLoopSchema.parse(snap.data());
    authorizeLoopAction(grant.actor, loop);
    if (
      action.action === "assign" &&
      action.to &&
      !project.members[action.to.holderId]
    ) {
      throw new RecordRuleBroken(
        "invalid",
        "Hand work only to someone on the project",
      );
    }
    const next =
      action.action === "claim"
        ? claimLoop(loop, grant.actor, now, action.minutes)
        : action.action === "release"
          ? releaseLoop(loop, grant.actor, now)
          : action.action === "assign"
            ? assignLoop(loop, action.to)
            : closeLoop(
                loop,
                grant.actor,
                now,
                action.outcome,
                action.evidence,
              );
    tx.set(ref, recordLoopSchema.parse(next));
    signalChanged(tx, db, project, loop, next, grant.actor, now);
    const inbox = inboxRef(db, projectId, loopId);
    if (next.state === "closed" || !next.assignee) {
      tx.delete(inbox);
    } else {
      tx.set(inbox, inboxEntry(project, next, next.assignee, now));
    }
    writeInternalEvent(
      tx,
      db,
      projectId,
      grant.actor,
      now,
      "loop",
      `${action.action === "close" ? `Closed (${action.outcome})` : action.action === "claim" ? "Claimed" : action.action === "assign" ? (action.to ? `Handed to ${action.to.label ?? "a person"}` : "Taken back") : "Released"}: ${loop.title}`.slice(
        0,
        280,
      ),
      `${loopId}:${next.revision}`,
      { loopId },
    );
    // An answered request is a decision: the next time, it's already made.
    if (loop.kind === "request" && action.action === "close") {
      writeInternalEvent(
        tx,
        db,
        projectId,
        grant.actor,
        now,
        "project",
        `${action.outcome === "done" ? "Approved" : "Declined"}: ${loop.title}`.slice(
          0,
          280,
        ),
        `answer:${loopId}`,
        { loopId },
      );
    }
    return next;
  });
}

/** The stage the last fold saw; a project never folded counts as an idea. */
async function stageOf(db: Firestore, projectId: string, tx: Transaction) {
  const snap = await tx.get(
    projectRef(db, projectId)
      .collection(RECORD_COLLECTIONS.state)
      .doc("current"),
  );
  return recordStageSchema.catch("idea").parse(snap.get("state.stage"));
}

/**
 * Change a project's brief. People write, accept and set boundaries; agents
 * only propose. A kept change moves the version, and agents that cite an
 * older one are turned away until they read it again.
 */
export async function changeBrief(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  op: BriefOp,
  now: Date,
): Promise<RecordProject> {
  return db.runTransaction(async (tx) => {
    const project = await loadProject(db, projectId, tx);
    authorize(grant, project, op.op === "propose" ? "record" : "manage");
    const { brief, summary } = applyBriefOp(
      project.brief,
      op,
      grant.actor,
      now,
      () => randomUUID().replace(/-/gu, "").slice(0, 20),
    );
    if (brief === project.brief) {
      return project;
    }
    const next = recordProjectSchema.parse({
      ...project,
      brief,
      updatedAt: now.toISOString(),
      revision: project.revision + 1,
    });
    tx.set(projectRef(db, projectId), next);
    signalBriefChanged(tx, db, next, summary, grant.actor, now);
    if (op.op === "propose" && op.section === "company") {
      const added = brief.lines.at(-1);
      if (added?.state === "proposed") {
        signalProposed(
          tx,
          db,
          next,
          { lineId: added.id, text: added.text },
          grant.actor,
          now,
        );
      }
    }
    if (summary) {
      writeInternalEvent(
        tx,
        db,
        projectId,
        grant.actor,
        now,
        "project",
        `${summary}`.slice(0, 280),
        `brief${brief.version}`,
      );
    }
    return next;
  });
}

/** Remember which brief an agent read, at most once an hour per version. */
async function rememberBriefRead(
  db: Firestore,
  grant: ActorGrant,
  project: RecordProject,
  now: Date,
): Promise<void> {
  if (grant.actor.kind !== "agent") {
    return;
  }
  const ref = child(
    db,
    project.id,
    RECORD_COLLECTIONS.briefReads,
    grant.actor.keyId,
  );
  const held = await ref.get();
  const version = project.brief.version;
  if (
    held.exists &&
    held.get("version") === version &&
    now.getTime() - Date.parse(String(held.get("at"))) < 3_600_000
  ) {
    return;
  }
  await ref.set({
    holderId: grant.actor.holderId,
    label: grant.actor.label,
    version,
    at: now.toISOString(),
  });
}

export interface BriefRead {
  readonly holderId: string;
  readonly label: string;
  readonly version: number;
  readonly at: string;
}

export interface ProjectBrief {
  readonly project: RecordProject;
  readonly sources: readonly RecordSource[];
  readonly state: ProjectState;
  readonly openLoops: readonly RecordLoop[];
  readonly recent: readonly RecordEvent[];
  /** Recorded days, oldest first. */
  readonly trend: readonly TrendDay[];
  /** For a person: when they last looked, and how much others did since. */
  readonly seen: {
    readonly at: string | null;
    readonly newByOthers: number;
  } | null;
  /** For a person: which agents read the brief lately, and which version. */
  readonly briefReads: readonly BriefRead[];
}

async function readParts(db: Firestore, project: RecordProject, now: Date) {
  const base = projectRef(db, project.id);
  const [sources, loops, recent, latest] = await Promise.all([
    base.collection(RECORD_COLLECTIONS.sources).get(),
    base
      .collection(RECORD_COLLECTIONS.loops)
      .where("state", "in", ["open", "claimed"])
      .limit(500)
      .get(),
    base
      .collection(RECORD_COLLECTIONS.events)
      .orderBy("recordedAt", "desc")
      .limit(RECENT_EVENTS)
      .get(),
    base.collection(RECORD_COLLECTIONS.latest).limit(500).get(),
  ]);
  const parsedSources = sources.docs.map((d) =>
    recordSourceSchema.parse(d.data()),
  );
  const openLoops = loops.docs.map((d) => recordLoopSchema.parse(d.data()));
  const recentEvents = recent.docs.map((d) =>
    recordEventSchema.parse(d.data()),
  );
  const recentIds = new Set(recentEvents.map((e) => e.id));
  const latestEvents = latest.docs
    .map((d) => recordEventSchema.parse(d.data()))
    .filter((e) => !recentIds.has(e.id));
  const state = foldState({
    project,
    sources: parsedSources,
    events: [...recentEvents, ...latestEvents],
    openLoops,
    now,
  });
  return { sources: parsedSources, openLoops, recent: recentEvents, state };
}

export async function readBrief(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  now: Date,
): Promise<ProjectBrief> {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "read");
  const [parts, reads, cursor] = await Promise.all([
    readParts(db, project, now),
    grant.actor.kind === "person"
      ? projectRef(db, projectId)
          .collection(RECORD_COLLECTIONS.briefReads)
          .orderBy("at", "desc")
          .limit(20)
          .get()
      : null,
    grant.actor.kind === "person"
      ? child(
          db,
          projectId,
          RECORD_COLLECTIONS.cursors,
          grant.principalId,
        ).get()
      : null,
  ]);
  const seenAt = cursor?.exists ? String(cursor.get("seenAt")) : null;
  const seen =
    grant.actor.kind === "person"
      ? {
          at: seenAt,
          newByOthers: parts.recent.filter(
            (event) =>
              (seenAt === null || event.recordedAt > seenAt) &&
              !(
                event.actor.kind === "person" &&
                event.actor.id === grant.principalId
              ),
          ).length,
        }
      : null;
  const trend = await rememberDay(db, projectId, parts.state, now);
  if (parts.state.quiet) {
    await signalQuiet(db, project, parts.state.lastMovementAt, now).catch(
      () => undefined,
    );
  }
  void projectRef(db, projectId)
    .collection(RECORD_COLLECTIONS.state)
    .doc("current")
    .set({
      state: parts.state,
      trend,
      foldedAt: now.toISOString(),
      revision: project.revision,
      fold: FOLD_VERSION,
    })
    .catch(() => undefined);
  await rememberBriefRead(db, grant, project, now).catch(() => undefined);
  const briefReads: BriefRead[] = (reads?.docs ?? []).map((d) => ({
    holderId: String(d.get("holderId")),
    label: String(d.get("label")),
    version: Number(d.get("version")),
    at: String(d.get("at")),
  }));
  return { project, ...parts, seen, trend, briefReads };
}

/** A person marks a project read; their "since you looked" starts again. */
export async function markSeen(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  now: Date,
): Promise<void> {
  if (grant.actor.kind !== "person") {
    return;
  }
  const project = await loadProject(db, projectId);
  authorize(grant, project, "read");
  await child(db, projectId, RECORD_COLLECTIONS.cursors, grant.principalId).set(
    {
      seenAt: now.toISOString(),
    },
  );
}

/** When this person last looked at each project; null for never. */
export async function readSeen(
  db: Firestore,
  grant: ActorGrant,
  projectIds: readonly string[],
): Promise<Record<string, string | null>> {
  const seen: Record<string, string | null> = {};
  if (grant.actor.kind !== "person" || projectIds.length === 0) {
    return seen;
  }
  const refs = projectIds.map((projectId) =>
    child(db, projectId, RECORD_COLLECTIONS.cursors, grant.principalId),
  );
  const snaps = await db.getAll(...refs);
  projectIds.forEach((projectId, index) => {
    const snap = snaps[index];
    seen[projectId] = snap?.exists ? String(snap.get("seenAt")) : null;
  });
  return seen;
}

export async function listEvents(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  options: { before?: string; limit: number },
): Promise<{ events: RecordEvent[]; next: string | null }> {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "read");
  let query = projectRef(db, projectId)
    .collection(RECORD_COLLECTIONS.events)
    .orderBy("recordedAt", "desc")
    .orderBy("__name__", "desc")
    .limit(options.limit + 1);
  if (options.before) {
    const [at, id] = options.before.split("~");
    query = query.startAfter(at, id);
  }
  const snap = await query.get();
  const events = snap.docs
    .slice(0, options.limit)
    .map((d) => recordEventSchema.parse(d.data()));
  const last = events.at(-1);
  return {
    events,
    next:
      snap.docs.length > options.limit && last
        ? `${last.recordedAt}~${last.id}`
        : null,
  };
}

/**
 * How long a write may still be committing after the time it was stamped
 * with. A changes cursor never moves past now minus this, so a slow write is
 * read again rather than skipped.
 */
const CHANGES_SETTLE_MS = 60_000;

/**
 * What was recorded on a project after a cursor, oldest first: how a
 * teammate's agent catches up without anyone writing a status message.
 * Changes from the last minute can come again on the next read (same ids);
 * none is ever skipped. Without a cursor it returns only where to start.
 */
export async function readChanges(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  options: { since: string | undefined; limit: number; now: Date },
): Promise<ChangesResponse> {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "read");
  // Event ids are hex, so "0" sorts before every one stamped at that time.
  const settled = changesCursorOf({
    recordedAt: new Date(
      options.now.getTime() - CHANGES_SETTLE_MS,
    ).toISOString(),
    id: "0",
  });
  if (!options.since) {
    return { changes: [], cursor: settled, more: false };
  }
  const split = options.since.lastIndexOf("~");
  const snap = await projectRef(db, projectId)
    .collection(RECORD_COLLECTIONS.events)
    .orderBy("recordedAt", "asc")
    .orderBy("__name__", "asc")
    .startAfter(options.since.slice(0, split), options.since.slice(split + 1))
    .limit(options.limit + 1)
    .get();
  const page = snap.docs
    .slice(0, options.limit)
    .map((d) => recordEventSchema.parse(d.data()));
  const more = snap.docs.length > options.limit;
  const last = page.at(-1);
  // Paging through a backlog moves on page by page; once caught up, the
  // cursor stops at the settle line so the last minute is read again.
  const cursor =
    more && last ? changesCursorOf(last) : laterCursor(options.since, settled);
  return { changes: page.map(recordChangeOf), cursor, more };
}

function laterCursor(a: string, b: string): string {
  const time = (cursor: string) => cursor.slice(0, cursor.lastIndexOf("~"));
  return time(a) >= time(b) ? a : b;
}

/** A project's submissions, newest first: who applied where, so nobody applies twice. */
export async function readSubmissions(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
): Promise<RecordEvent[]> {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "read");
  const snap = await projectRef(db, projectId)
    .collection(RECORD_COLLECTIONS.events)
    .where("kind", "==", "submission")
    .limit(200)
    .get();
  return snap.docs
    .map((d) => recordEventSchema.parse(d.data()))
    .sort((a, b) => b.at.localeCompare(a.at));
}

export interface PortfolioRow {
  readonly project: Pick<
    RecordProject,
    | "id"
    | "name"
    | "line"
    | "status"
    | "visibility"
    | "revision"
    | "memberIds"
    | "groups"
  >;
  readonly state: ProjectState;
  /** Recorded days, oldest first; a quiet day has none. */
  readonly trend: readonly TrendDay[];
}

/** Every project an actor can reach, each with its cached state (at most 30 s old). */
export async function readPortfolio(
  db: Firestore,
  grant: ActorGrant,
  now: Date,
): Promise<PortfolioRow[]> {
  const snap = await db
    .collection(RECORD_COLLECTIONS.projects)
    .where("memberIds", "array-contains", grant.principalId)
    .limit(1000)
    .get();
  const projects = snap.docs
    .map((d) => recordProjectSchema.parse(d.data()))
    .filter(
      (p) => grant.projectIds === null || grant.projectIds.includes(p.id),
    );
  const rows: PortfolioRow[] = [];
  const queue = [...projects];
  const worker = async () => {
    for (let project = queue.shift(); project; project = queue.shift()) {
      const cacheRef = projectRef(db, project.id)
        .collection(RECORD_COLLECTIONS.state)
        .doc("current");
      // A cached state is good until anything is recorded after it was folded
      // (every write, loop change included, appends an event), and for a few
      // minutes at most, since claims lapse and projects go quiet with time.
      const [cached, newest] = await Promise.all([
        cacheRef.get(),
        projectRef(db, project.id)
          .collection(RECORD_COLLECTIONS.events)
          .orderBy("recordedAt", "desc")
          .limit(1)
          .select("recordedAt")
          .get(),
      ]);
      const foldedAt = cached.exists ? String(cached.get("foldedAt")) : "";
      const lastWrite = newest.docs[0]
        ? String(newest.docs[0].get("recordedAt"))
        : "";
      const fresh =
        cached.exists &&
        Date.parse(foldedAt) > now.getTime() - STATE_FRESH_MS &&
        cached.get("revision") === project.revision &&
        cached.get("fold") === FOLD_VERSION &&
        lastWrite < foldedAt;
      let state = fresh ? (cached.get("state") as ProjectState) : null;
      let trend = fresh ? trendSchema.parse(cached.get("trend")) : [];
      if (!state) {
        state = (await readParts(db, project, now)).state;
        trend = await rememberDay(db, project.id, state, now);
        if (state.quiet) {
          await signalQuiet(db, project, state.lastMovementAt, now).catch(
            () => undefined,
          );
        }
        await cacheRef
          .set({
            state,
            trend,
            foldedAt: now.toISOString(),
            revision: project.revision,
            fold: FOLD_VERSION,
          })
          .catch(() => undefined);
      }
      rows.push({
        project: {
          id: project.id,
          name: project.name,
          line: project.line,
          status: project.status,
          visibility: project.visibility,
          revision: project.revision,
          memberIds: project.memberIds,
          groups: project.groups,
        },
        state,
        trend: trend.slice(-60),
      });
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(8, projects.length) }, worker),
  );
  const weight = (row: PortfolioRow) =>
    row.project.status === "active"
      ? 0
      : row.project.status === "paused"
        ? 1
        : 2;
  return rows.sort(
    (a, b) =>
      weight(a) - weight(b) ||
      b.state.attention.length - a.state.attention.length ||
      a.project.name.localeCompare(b.project.name),
  );
}

/* Agent keys: one per agent, labeled and scoped, revocable alone. */

const KEY_PREFIX = "bpk_";

export async function mintAgentKey(
  db: Firestore,
  holderId: string,
  input: {
    label: string;
    scopes: AgentKey["scopes"];
    projectIds: string[] | null;
  },
  now: Date,
): Promise<{ key: Omit<AgentKey, "secretHash">; token: string }> {
  const live = await db
    .collection(RECORD_COLLECTIONS.agentKeys)
    .where("holderId", "==", holderId)
    .where("revokedAt", "==", null)
    .count()
    .get();
  if (live.data().count >= 50) {
    throw new RecordRuleBroken("invalid", "Revoke a key before adding another");
  }
  const id = randomBytes(9)
    .toString("base64url")
    .replace(/[^A-Za-z0-9]/gu, "x");
  const secret = randomBytes(24).toString("base64url");
  const key = agentKeySchema.parse({
    id,
    holderId,
    label: input.label,
    scopes: [...new Set(input.scopes)],
    projectIds: input.projectIds,
    secretHash: sha256(secret),
    createdAt: now.toISOString(),
    lastUsedAt: null,
    revokedAt: null,
  });
  await db.collection(RECORD_COLLECTIONS.agentKeys).doc(id).create(key);
  const { secretHash: _, ...shown } = key;
  return { key: shown, token: `${KEY_PREFIX}${id}.${secret}` };
}

export async function listAgentKeys(
  db: Firestore,
  holderId: string,
): Promise<Omit<AgentKey, "secretHash">[]> {
  const snap = await db
    .collection(RECORD_COLLECTIONS.agentKeys)
    .where("holderId", "==", holderId)
    .limit(200)
    .get();
  return snap.docs.map((d) => {
    const { secretHash: _, ...shown } = agentKeySchema.parse(d.data());
    return shown;
  });
}

export async function revokeAgentKey(
  db: Firestore,
  holderId: string,
  keyId: string,
  now: Date,
): Promise<void> {
  await db.runTransaction(async (tx) => {
    const ref = db.collection(RECORD_COLLECTIONS.agentKeys).doc(keyId);
    const snap = await tx.get(ref);
    if (!snap.exists || snap.get("holderId") !== holderId) {
      throw new RecordRuleBroken("not-found", "That key is unavailable");
    }
    if (!snap.get("revokedAt")) {
      tx.update(ref, { revokedAt: now.toISOString() });
    }
  });
}

/** Resolve a bearer token to a grant. Looks up by id, compares in constant time. */
export async function verifyAgentKey(
  db: Firestore,
  token: string,
  now: Date,
): Promise<ActorGrant | null> {
  const match = /^bpk_([A-Za-z0-9]{6,32})\.([A-Za-z0-9_-]{20,64})$/u.exec(
    token,
  );
  if (!match) {
    return null;
  }
  const snap = await db
    .collection(RECORD_COLLECTIONS.agentKeys)
    .doc(match[1]!)
    .get();
  if (!snap.exists) {
    return null;
  }
  const key = agentKeySchema.safeParse(snap.data());
  if (!key.success || key.data.revokedAt) {
    return null;
  }
  const expected = Buffer.from(key.data.secretHash, "hex");
  const actual = Buffer.from(sha256(match[2]!), "hex");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return null;
  }
  if (
    !key.data.lastUsedAt ||
    Date.parse(key.data.lastUsedAt) < now.getTime() - 3_600_000
  ) {
    void snap.ref
      .update({ lastUsedAt: now.toISOString() })
      .catch(() => undefined);
  }
  return {
    actor: {
      kind: "agent",
      keyId: key.data.id,
      holderId: key.data.holderId,
      label: key.data.label,
    },
    principalId: key.data.holderId,
    scopes: key.data.scopes,
    projectIds: key.data.projectIds,
  };
}

export function personGrant(uid: string): ActorGrant {
  return {
    actor: { kind: "person", id: uid },
    principalId: uid,
    scopes: "person",
    projectIds: null,
  };
}

/** A system job (an import, a connector) acting for one owner. */
export function systemGrant(job: string, onBehalfOf: string): ActorGrant {
  return {
    actor: { kind: "system", job },
    principalId: onBehalfOf,
    scopes: ["read", "record", "loops", "sources", "manage"],
    projectIds: null,
  };
}

/** The project a source belongs to, if the caller can see it. */
export async function findProjectBySource(
  db: Firestore,
  grant: ActorGrant,
  kind: SourceKind,
  ref: string,
): Promise<{ project: RecordProject; source: RecordSource } | null> {
  const key = sourceKey(kind, ref);
  const claimed = await db
    .collection(RECORD_COLLECTIONS.sourceKeys)
    .doc(sha256(key))
    .get();
  if (!claimed.exists) {
    return null;
  }
  const projectId = String(claimed.get("projectId"));
  const project = await loadProject(db, projectId).catch(() => null);
  if (!project || !project.members[grant.principalId]) {
    return null;
  }
  authorize(grant, project, "read");
  const source = await child(
    db,
    projectId,
    RECORD_COLLECTIONS.sources,
    String(claimed.get("sourceId")),
  ).get();
  return source.exists
    ? { project, source: recordSourceSchema.parse(source.data()) }
    : null;
}

export interface FeedItem {
  readonly project: { readonly id: string; readonly name: string };
  readonly event: RecordEvent;
}

/**
 * What happened across every reachable project, newest first: the shared
 * memory three founders and their agents read instead of asking each other.
 */
export async function readFeed(
  db: Firestore,
  grant: ActorGrant,
  options: {
    kinds?: readonly RecordEvent["kind"][];
    query?: string;
    limit: number;
    perProject?: number;
  },
): Promise<FeedItem[]> {
  const snap = await db
    .collection(RECORD_COLLECTIONS.projects)
    .where("memberIds", "array-contains", grant.principalId)
    .limit(1000)
    .get();
  const projects = snap.docs
    .map((d) => recordProjectSchema.parse(d.data()))
    .filter(
      (p) => grant.projectIds === null || grant.projectIds.includes(p.id),
    );
  const terms = (options.query ?? "")
    .toLowerCase()
    .split(/\s+/u)
    .filter(Boolean);
  const perProject = options.perProject ?? 100;
  const items: FeedItem[] = [];
  const queue = [...projects];
  const worker = async () => {
    for (let project = queue.shift(); project; project = queue.shift()) {
      const events = await projectRef(db, project.id)
        .collection(RECORD_COLLECTIONS.events)
        .orderBy("recordedAt", "desc")
        .limit(perProject)
        .get();
      for (const doc of events.docs) {
        const event = recordEventSchema.parse(doc.data());
        if (options.kinds && !options.kinds.includes(event.kind)) {
          continue;
        }
        const text =
          `${event.title} ${event.body ?? ""} ${project.name}`.toLowerCase();
        if (terms.some((term) => !text.includes(term))) {
          continue;
        }
        items.push({ project: { id: project.id, name: project.name }, event });
      }
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(8, projects.length) }, worker),
  );
  return items
    .sort((a, b) => b.event.recordedAt.localeCompare(a.event.recordedAt))
    .slice(0, options.limit);
}

/**
 * A person chooses what the world may see, one event at a time. Only kinds
 * that can ever be public flip; everything else stays private.
 */
export async function setPublished(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  eventIds: readonly string[],
  published: boolean,
  now: Date,
): Promise<number> {
  return db.runTransaction(async (tx) => {
    const project = await loadProject(db, projectId, tx);
    authorize(grant, project, "publish");
    const refs = eventIds.map((id) =>
      child(db, projectId, RECORD_COLLECTIONS.events, id),
    );
    const snaps = refs.length ? await tx.getAll(...refs) : [];
    let changed = 0;
    for (const snap of snaps) {
      if (!snap.exists) {
        continue;
      }
      const event = recordEventSchema.parse(snap.data());
      if (
        !EVENT_KIND_RULES[event.kind].publishable ||
        event.published === published
      ) {
        continue;
      }
      tx.update(snap.ref, { published });
      changed += 1;
    }
    if (changed > 0) {
      writeInternalEvent(
        tx,
        db,
        projectId,
        grant.actor,
        now,
        "project",
        `${published ? "Published" : "Unpublished"} ${changed} update${changed === 1 ? "" : "s"}`,
        `publish:${eventIds.join(",")}:${published}:${now.getTime()}`,
      );
    }
    return changed;
  });
}

/*
 * Migration from the legacy builder records. Only the migration calls these:
 * a read of what it already wrote, membership for projects it created, and
 * an undo that removes only its own documents.
 */

export interface MigrationFootprint {
  readonly project: RecordProject | null;
  readonly sourceKeys: ReadonlySet<string>;
  readonly eventIds: ReadonlySet<string>;
  readonly closedLoopIds: ReadonlySet<string>;
}

const NO_FOOTPRINT: MigrationFootprint = {
  project: null,
  sourceKeys: new Set(),
  eventIds: new Set(),
  closedLoopIds: new Set(),
};

async function footprintOf(
  db: Firestore,
  projectId: string,
): Promise<MigrationFootprint> {
  const snap = await projectRef(db, projectId).get();
  if (!snap.exists) {
    return NO_FOOTPRINT;
  }
  const base = projectRef(db, projectId);
  const [sources, events, closed] = await Promise.all([
    base.collection(RECORD_COLLECTIONS.sources).get(),
    base.collection(RECORD_COLLECTIONS.events).select().get(),
    base
      .collection(RECORD_COLLECTIONS.loops)
      .where("state", "==", "closed")
      .select()
      .get(),
  ]);
  return {
    project: recordProjectSchema.parse(snap.data()),
    sourceKeys: new Set(
      sources.docs.map((d) => recordSourceSchema.parse(d.data()).key),
    ),
    eventIds: new Set(events.docs.map((d) => d.id)),
    closedLoopIds: new Set(closed.docs.map((d) => d.id)),
  };
}

/** What already exists for each project id. Reads only. */
export async function readMigrationFootprint(
  db: Firestore,
  projectIds: readonly string[],
): Promise<Map<string, MigrationFootprint>> {
  const out = new Map<string, MigrationFootprint>();
  const queue = [...projectIds];
  const worker = async () => {
    for (let id = queue.shift(); id; id = queue.shift()) {
      out.set(id, await footprintOf(db, id));
    }
  };
  await Promise.all(Array.from({ length: Math.min(8, queue.length) }, worker));
  return out;
}

function createdByJob(project: RecordProject, job: string): boolean {
  return project.createdBy.kind === "system" && project.createdBy.job === job;
}

/**
 * Adds the people a legacy project already had. Only on a project this job
 * created, never removes anyone and never lowers an owner to a viewer.
 */
export async function importProjectMembers(
  db: Firestore,
  job: string,
  projectId: string,
  members: Readonly<Record<string, "owner" | "viewer">>,
  now: Date,
): Promise<RecordProject> {
  return db.runTransaction(async (tx) => {
    const project = await loadProject(db, projectId, tx);
    if (!createdByJob(project, job)) {
      throw new RecordRuleBroken(
        "forbidden",
        "Only the import that created a project adds its people",
      );
    }
    const add = Object.fromEntries(
      Object.entries(members).filter(([uid]) => !project.members[uid]),
    );
    if (Object.keys(add).length === 0) {
      return project;
    }
    const merged = changeMembers(project, { add });
    const next = recordProjectSchema.parse({
      ...project,
      members: merged,
      memberIds: Object.keys(merged),
      updatedAt: now.toISOString(),
      revision: project.revision + 1,
    });
    tx.set(projectRef(db, projectId), next);
    writeInternalEvent(
      tx,
      db,
      projectId,
      { kind: "system", job },
      now,
      "project",
      "Brought over who was on this project",
      `rev${next.revision}`,
    );
    return next;
  });
}

export type RollbackOutcome =
  | { readonly outcome: "deleted"; readonly documents: number }
  | { readonly outcome: "absent" }
  | { readonly outcome: "kept"; readonly reason: string };

/**
 * Deletes a project this job created, but only while everything in it is
 * still the job's own: its events (by id, or internal ones it wrote), the
 * loops those events opened, and the sources it attached. Anything a person
 * or agent added since keeps the whole project in place.
 */
export async function rollbackMigratedProject(
  db: Firestore,
  job: string,
  projectId: string,
  ownEventIds: ReadonlySet<string>,
): Promise<RollbackOutcome> {
  const base = projectRef(db, projectId);
  const snap = await base.get();
  if (!snap.exists) {
    return { outcome: "absent" };
  }
  const project = recordProjectSchema.parse(snap.data());
  if (!createdByJob(project, job)) {
    return { outcome: "kept", reason: "not created by the migration" };
  }
  const [events, loops, sources, latest, state, cursors] = await Promise.all(
    [
      RECORD_COLLECTIONS.events,
      RECORD_COLLECTIONS.loops,
      RECORD_COLLECTIONS.sources,
      RECORD_COLLECTIONS.latest,
      RECORD_COLLECTIONS.state,
      RECORD_COLLECTIONS.cursors,
    ].map((name) => base.collection(name).get()),
  );
  const isJob = (actor: Actor) => actor.kind === "system" && actor.job === job;
  const ownEvent = (event: RecordEvent) =>
    ownEventIds.has(event.id) ||
    (EVENT_KIND_RULES[event.kind].internal === true && isJob(event.actor));
  const foreign =
    events!.docs.some((d) => !ownEvent(recordEventSchema.parse(d.data()))) ||
    loops!.docs.some(
      (d) => !ownEventIds.has(recordLoopSchema.parse(d.data()).openEventId),
    ) ||
    sources!.docs.some(
      (d) => !isJob(recordSourceSchema.parse(d.data()).attachedBy),
    ) ||
    latest!.docs.some((d) => !ownEventIds.has(String(d.get("id")))) ||
    !cursors!.empty;
  if (foreign) {
    return { outcome: "kept", reason: "changed by someone since the move" };
  }
  const keyRefs = sources!.docs.map((d) =>
    db
      .collection(RECORD_COLLECTIONS.sourceKeys)
      .doc(sha256(recordSourceSchema.parse(d.data()).key)),
  );
  const keySnaps = keyRefs.length ? await db.getAll(...keyRefs) : [];
  // Keys first and the project last, so an interrupted undo can run again.
  const refs = [
    ...keySnaps
      .filter((k) => k.exists && k.get("projectId") === projectId)
      .map((k) => k.ref),
    ...[events!, loops!, sources!, latest!, state!].flatMap((q) =>
      q.docs.map((d) => d.ref),
    ),
  ];
  for (let i = 0; i < refs.length; i += 400) {
    const batch = db.batch();
    for (const ref of refs.slice(i, i + 400)) {
      batch.delete(ref);
    }
    await batch.commit();
  }
  await deleteProjectSignals(db, projectId);
  await base.delete();
  return { outcome: "deleted", documents: refs.length + 1 };
}

/* Handoffs: one inbox document per item handed to someone. */

function inboxRef(db: Firestore, projectId: string, loopId: string) {
  return db.collection(RECORD_COLLECTIONS.inbox).doc(`${projectId}_${loopId}`);
}

function inboxEntry(
  project: Pick<RecordProject, "id" | "name">,
  loop: RecordLoop,
  to: Assignee,
  now: Date,
) {
  return {
    holderId: to.holderId,
    label: to.label,
    projectId: project.id,
    projectName: project.name,
    loopId: loop.id,
    kind: loop.kind,
    title: loop.title,
    severity: loop.severity ?? null,
    run: loop.run ?? null,
    state: loop.state,
    assignedAt: now.toISOString(),
  };
}

export interface InboxItem {
  readonly projectId: string;
  readonly projectName: string;
  readonly loopId: string;
  readonly kind: RecordLoop["kind"];
  readonly title: string;
  readonly severity: RecordLoop["severity"] | null;
  readonly run: RecordLoop["run"] | null;
  readonly label: string | null;
  readonly assignedAt: string;
}

/**
 * What has been handed to this caller: for an agent, items handed to it by
 * name or to its person; for a person, items handed to them. Scheduled runs
 * that are due go out first, so a runner polling here keeps them moving.
 */
export async function readInbox(
  db: Firestore,
  grant: ActorGrant,
  now: Date,
): Promise<InboxItem[]> {
  if (grant.actor.kind !== "person" && grant.actor.kind !== "agent") {
    return [];
  }
  await runDueSchedules(db, grant, now).catch(() => undefined);
  const label = grant.actor.kind === "agent" ? grant.actor.label : null;
  // Read only what's handed to this agent by name, and to its person: a busy
  // person's other agents never crowd its own work out of the window.
  const labels = label === null ? [null] : [label, null];
  const snaps = await Promise.all(
    labels.map((wanted) =>
      db
        .collection(RECORD_COLLECTIONS.inbox)
        .where("holderId", "==", grant.principalId)
        .where("label", "==", wanted)
        .limit(500)
        .get(),
    ),
  );
  const docs = snaps.flatMap((snap) => snap.docs);
  const reachable = await readableProjects(
    db,
    grant,
    docs.map((doc) => String(doc.get("projectId"))),
  );
  return docs
    .filter((doc) => reachable.has(String(doc.get("projectId"))))
    .map((doc) => ({
      projectId: String(doc.get("projectId")),
      projectName: String(doc.get("projectName")),
      loopId: String(doc.get("loopId")),
      kind: recordLoopSchema.shape.kind.parse(doc.get("kind")),
      title: String(doc.get("title")),
      severity:
        recordLoopSchema.shape.severity.parse(
          doc.get("severity") ?? undefined,
        ) ?? null,
      run:
        recordLoopSchema.shape.run.parse(doc.get("run") ?? undefined) ?? null,
      label: doc.get("label") === null ? null : String(doc.get("label")),
      assignedAt: String(doc.get("assignedAt")),
    }))
    .filter((item) =>
      grant.actor.kind === "agent"
        ? item.label === null || item.label === label
        : item.label === null,
    )
    .sort((a, b) => a.assignedAt.localeCompare(b.assignedAt));
}

/**
 * The projects among `ids` this grant can read right now, by id, checked
 * against the project itself: membership and a key's projects both count.
 */
async function readableProjects(
  db: Firestore,
  grant: ActorGrant,
  ids: readonly string[],
): Promise<Map<string, RecordProject>> {
  const unique = [...new Set(ids)];
  const snaps = unique.length
    ? await db.getAll(...unique.map((id) => projectRef(db, id)))
    : [];
  const open = new Map<string, RecordProject>();
  for (const snap of snaps) {
    const project = snap.exists
      ? recordProjectSchema.safeParse(snap.data()).data
      : undefined;
    if (!project) {
      continue;
    }
    try {
      authorize(grant, project, "read");
      open.set(project.id, project);
    } catch {
      // Left it, or the key doesn't reach it.
    }
  }
  return open;
}

/* Trends: one line per day per project, kept beside the cached state. */

async function rememberDay(
  db: Firestore,
  projectId: string,
  state: ProjectState,
  now: Date,
): Promise<TrendDay[]> {
  const ref = projectRef(db, projectId)
    .collection(RECORD_COLLECTIONS.state)
    .doc("trend");
  try {
    const before = trendSchema.parse((await ref.get()).get("days"));
    const days = trendWith(before, state, now);
    // Written only when today's line moved, so a screen polling doesn't write.
    if (JSON.stringify(days.at(-1)) !== JSON.stringify(before.at(-1))) {
      await ref.set({ days });
    }
    return days;
  } catch {
    return [];
  }
}

/* Skill runs: one skill, one runner, many projects. */

const SCHEDULE_MS = { day: 86_400_000, week: 7 * 86_400_000 } as const;

export interface RunView {
  readonly run: RecordRun;
  readonly items: readonly {
    readonly projectId: string;
    readonly projectName: string;
    readonly status: "waiting" | "running" | "done" | "dropped" | "skipped";
    readonly note: string | null;
  }[];
}

export async function createRun(
  db: Firestore,
  grant: ActorGrant,
  input: RunInput,
  now: Date,
  scheduleId: string | null = null,
): Promise<RecordRun> {
  // A run hands out work: a key needs to be able to record, and reaches
  // only its own projects, now and on every repeat.
  if (grant.scopes !== "person" && !grant.scopes.includes("record")) {
    throw new RecordRuleBroken("forbidden", "This key cannot record");
  }
  const clientId = input.clientId ?? randomUUID();
  const runId = `r${sha256(`${grant.principalId}\n${clientId}`).slice(0, 31)}`;
  const existing = await db
    .collection(RECORD_COLLECTIONS.runs)
    .doc(runId)
    .get();
  if (existing.exists) {
    return withoutMembers(recordRunSchema.parse(existing.data()));
  }
  const reachable = await db
    .collection(RECORD_COLLECTIONS.projects)
    .where("memberIds", "array-contains", grant.principalId)
    .limit(1000)
    .get();
  const projects = reachable.docs
    .map((d) => recordProjectSchema.parse(d.data()))
    .filter((p) => p.status === "active")
    .filter((p) => grant.projectIds === null || grant.projectIds.includes(p.id))
    .filter((p) =>
      "all" in input.target
        ? true
        : "group" in input.target
          ? p.groups.includes(input.target.group)
          : input.target.projectIds.includes(p.id),
    );
  if (projects.length === 0) {
    throw new RecordRuleBroken("invalid", "No active project matches");
  }
  const items: RecordRun["items"] = {};
  for (const project of projects) {
    try {
      if (!project.members[input.runner.holderId]) {
        items[project.id] = { skipped: "The runner's person isn't on it" };
        continue;
      }
      if (project.status !== "active") {
        items[project.id] = { skipped: "It's paused: agents touch nothing" };
        continue;
      }
      const [recorded] = await recordEvents(
        db,
        grant,
        project.id,
        [
          {
            clientId: `run-${runId}`,
            kind: "task",
            // A question run carries the question; the answer comes back as
            // a check named after the run's skill.
            title: (input.ask ?? `Run ${input.skill}`).slice(0, 280),
            body: input.ask
              ? `Answer in one line (RESULT: pass|warn|fail: <answer>). Recorded as the check "${input.skill}".`
              : undefined,
            data: {
              run: { id: runId, skill: input.skill },
              assignee: {
                holderId: input.runner.holderId,
                label: input.runner.label,
              },
            },
          },
        ],
        now,
      );
      items[project.id] = recorded?.loopId
        ? { loopId: recorded.loopId }
        : { skipped: "Couldn't hand it out" };
    } catch (error) {
      items[project.id] = {
        skipped:
          error instanceof RecordRuleBroken
            ? error.message.slice(0, 120)
            : "Couldn't hand it out",
      };
    }
  }
  const run = recordRunSchema.parse({
    id: runId,
    skill: input.skill,
    runner: input.runner,
    target: input.target,
    requestedBy: grant.actor,
    memberIds: [
      ...new Set([grant.principalId, ...projects.flatMap((p) => p.memberIds)]),
    ].slice(0, 200),
    items,
    createdAt: now.toISOString(),
    every: scheduleId ? null : input.every,
    nextAt:
      !scheduleId && input.every
        ? new Date(now.getTime() + SCHEDULE_MS[input.every]).toISOString()
        : null,
    scheduleId,
  });
  // A question run keeps its question; a skill run has none to store.
  const stored = input.ask ? { ...run, ask: input.ask } : run;
  await db.collection(RECORD_COLLECTIONS.runs).doc(runId).set(stored);
  return withoutMembers(stored);
}

/** Who may see a run is storage's business, never the caller's. */
function withoutMembers(run: RecordRun): RecordRun {
  return { ...run, memberIds: [] };
}

/**
 * The grant a schedule repeats under: no wider than the one that set it. A
 * key's schedule follows that key (revoked stops it, narrowed narrows it);
 * nobody's schedule outlives their access to the record.
 */
async function scheduleGrant(
  db: Firestore,
  schedule: RecordRun,
): Promise<ActorGrant | null> {
  const by = schedule.requestedBy;
  const owner = holderOf(by);
  if (!owner || !projectRecordEnabledFor(owner)) {
    return null;
  }
  const job = systemGrant("schedule", owner);
  if (by.kind === "person") {
    return job;
  }
  if (by.kind !== "agent") {
    return null;
  }
  if (by.keyId === accountKeyId(owner)) {
    // The old account key: the same reach authenticateRecord gives it.
    return { ...job, scopes: ["read", "record", "loops", "sources"] };
  }
  const snap = await db
    .collection(RECORD_COLLECTIONS.agentKeys)
    .doc(by.keyId)
    .get();
  const key = snap.exists ? agentKeySchema.safeParse(snap.data()).data : null;
  if (!key || key.revokedAt || key.holderId !== owner) {
    return null;
  }
  return { ...job, scopes: key.scopes, projectIds: key.projectIds };
}

/** Repeat every schedule that is due, once each, as the person who set it. */
async function runDueSchedules(
  db: Firestore,
  grant: ActorGrant,
  now: Date,
): Promise<void> {
  const snap = await db
    .collection(RECORD_COLLECTIONS.runs)
    .where("memberIds", "array-contains", grant.principalId)
    .limit(300)
    .get();
  const due = snap.docs
    .map((d) => recordRunSchema.parse(d.data()))
    .filter(
      (run) => run.every && run.nextAt && run.nextAt <= now.toISOString(),
    );
  for (const schedule of due) {
    const every = schedule.every;
    if (!every) {
      continue;
    }
    const ref = db.collection(RECORD_COLLECTIONS.runs).doc(schedule.id);
    const repeatAs = await scheduleGrant(db, schedule);
    if (!repeatAs) {
      // The key that set it is gone, or its person no longer has the record.
      await ref.update({ every: null, nextAt: null });
      continue;
    }
    // Only one reader takes the turn: the one that moves nextAt.
    const turn = await db.runTransaction(async (tx) => {
      const current = recordRunSchema.parse((await tx.get(ref)).data());
      if (!current.nextAt || current.nextAt > now.toISOString()) {
        return null;
      }
      tx.update(ref, {
        nextAt: new Date(now.getTime() + SCHEDULE_MS[every]).toISOString(),
      });
      return current.nextAt;
    });
    if (!turn) {
      continue;
    }
    await createRun(
      db,
      repeatAs,
      {
        skill: schedule.skill,
        runner: schedule.runner,
        target: schedule.target,
        every: null,
        clientId: `${schedule.id}-${turn.slice(0, 16)}`,
        ask: schedule.ask,
      },
      now,
      schedule.id,
    );
  }
}

/** Recent runs across this person's projects, each with where it stands per project. */
export async function listRuns(
  db: Firestore,
  grant: ActorGrant,
  now: Date,
): Promise<RunView[]> {
  await runDueSchedules(db, grant, now).catch(() => undefined);
  const snap = await db
    .collection(RECORD_COLLECTIONS.runs)
    .where("memberIds", "array-contains", grant.principalId)
    .limit(300)
    .get();
  const runs = snap.docs
    .map((d) => recordRunSchema.parse(d.data()))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 40);
  const views: RunView[] = [];
  for (const run of runs) {
    // Only the projects this caller can read right now, and nothing else a
    // run knows: who else could see it, or which other projects it touched.
    const readable = await readableProjects(db, grant, Object.keys(run.items));
    const entries = Object.entries(run.items).filter(([projectId]) =>
      readable.has(projectId),
    );
    if (entries.length === 0) {
      continue;
    }
    const loopRefs = entries.flatMap(([projectId, item]) =>
      "loopId" in item
        ? [child(db, projectId, RECORD_COLLECTIONS.loops, item.loopId)]
        : [],
    );
    const loops = loopRefs.length ? await db.getAll(...loopRefs) : [];
    const loopById = new Map(
      loops.flatMap((snap) =>
        snap.exists
          ? [[snap.id, recordLoopSchema.parse(snap.data())] as const]
          : [],
      ),
    );
    views.push({
      run: {
        ...run,
        memberIds: [],
        items: Object.fromEntries(entries),
        // Every visible item came from the target, so this never empties.
        target:
          "projectIds" in run.target
            ? {
                projectIds: run.target.projectIds.filter((id) =>
                  readable.has(id),
                ),
              }
            : run.target,
      },
      items: entries.map(([projectId, item]) => {
        const projectName = readable.get(projectId)?.name ?? "Project";
        if ("skipped" in item) {
          return {
            projectId,
            projectName,
            status: "skipped" as const,
            note: item.skipped,
          };
        }
        const loop = loopById.get(item.loopId);
        const status = !loop
          ? ("skipped" as const)
          : loop.state === "closed"
            ? loop.outcome === "done"
              ? ("done" as const)
              : ("dropped" as const)
            : loop.claim && Date.parse(loop.claim.until) > now.getTime()
              ? ("running" as const)
              : ("waiting" as const);
        return { projectId, projectName, status, note: null };
      }),
    });
  }
  return views;
}

/** A schedule stops; runs it already sent keep going. */
export async function stopSchedule(
  db: Firestore,
  grant: ActorGrant,
  runId: string,
): Promise<void> {
  const ref = db.collection(RECORD_COLLECTIONS.runs).doc(runId);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) {
      throw new RecordRuleBroken("not-found", "That run is unavailable");
    }
    const run = recordRunSchema.parse(snap.data());
    if (
      !run.memberIds.includes(grant.principalId) ||
      grant.actor.kind !== "person"
    ) {
      throw new RecordRuleBroken(
        "forbidden",
        "Only a person on it can stop it",
      );
    }
    tx.update(ref, { every: null, nextAt: null });
  });
}

/* People and the agents they run, across every project this person shares. */

export interface CrewAgent {
  readonly holderId: string;
  readonly label: string;
  readonly lastUsedAt: string | null;
  readonly skills: readonly Pick<AgentSkill, "name" | "description">[];
  readonly queued: number;
}

export async function readCrew(
  db: Firestore,
  grant: ActorGrant,
): Promise<{
  readonly people: readonly string[];
  readonly agents: readonly CrewAgent[];
  readonly groups: readonly string[];
}> {
  const projects = await db
    .collection(RECORD_COLLECTIONS.projects)
    .where("memberIds", "array-contains", grant.principalId)
    .limit(1000)
    .get();
  // Only the projects this caller can read: a key limited to some projects
  // sees the people and the queued work on those alone.
  const parsed = projects.docs
    .map((d) => recordProjectSchema.parse(d.data()))
    .filter((project) => {
      try {
        authorize(grant, project, "read");
        return true;
      } catch {
        return false;
      }
    });
  const shared = new Set(parsed.map((p) => p.id));
  const people = [...new Set(parsed.flatMap((p) => p.memberIds))].sort();
  const groups = [...new Set(parsed.flatMap((p) => p.groups))].sort();
  const agents: CrewAgent[] = [];
  for (let start = 0; start < people.length; start += 30) {
    const chunk = people.slice(start, start + 30);
    const [keys, inbox] = await Promise.all([
      db
        .collection(RECORD_COLLECTIONS.agentKeys)
        .where("holderId", "in", chunk)
        .limit(1000)
        .get(),
      db
        .collection(RECORD_COLLECTIONS.inbox)
        .where("holderId", "in", chunk)
        .limit(2000)
        .get(),
    ]);
    const queued = new Map<string, number>();
    for (const doc of inbox.docs) {
      if (!shared.has(String(doc.get("projectId")))) {
        continue;
      }
      const key = `${String(doc.get("holderId"))}:${String(doc.get("label") ?? "")}`;
      queued.set(key, (queued.get(key) ?? 0) + 1);
    }
    for (const doc of keys.docs) {
      const key = agentKeySchema.parse(doc.data());
      if (key.revokedAt) {
        continue;
      }
      agents.push({
        holderId: key.holderId,
        label: key.label,
        lastUsedAt: key.lastUsedAt,
        skills: (key.skills ?? []).map((skill) => ({
          name: skill.name,
          description: skill.description,
        })),
        queued: queued.get(`${key.holderId}:${key.label}`) ?? 0,
      });
    }
  }
  // Two keys with one name are one agent to a person: keep the latest seen.
  const byName = new Map<string, CrewAgent>();
  for (const agent of agents) {
    const key = `${agent.holderId}:${agent.label}`;
    const held = byName.get(key);
    if (!held || (agent.lastUsedAt ?? "") > (held.lastUsedAt ?? "")) {
      byName.set(key, {
        ...agent,
        skills: agent.skills.length ? agent.skills : (held?.skills ?? []),
      });
    }
  }
  return { people, agents: [...byName.values()], groups };
}

/** An agent says what it can do: its skills replace the ones it sent before. */
export async function setAgentSkills(
  db: Firestore,
  grant: ActorGrant,
  skills: readonly AgentSkill[],
  now: Date,
): Promise<number> {
  if (grant.actor.kind !== "agent") {
    throw new RecordRuleBroken(
      "forbidden",
      "Only an agent's key reports its skills",
    );
  }
  if (grant.actor.keyId === accountKeyId(grant.principalId)) {
    throw new RecordRuleBroken(
      "forbidden",
      "The account key has no skills to report; use an agent key",
    );
  }
  await db
    .collection(RECORD_COLLECTIONS.agentKeys)
    .doc(grant.actor.keyId)
    .update({ skills, skillsSyncedAt: now.toISOString() });
  return skills.length;
}

/* Leaving: when an account is deleted, its record goes with it. */

export interface RecordDeparture {
  readonly keysRevoked: number;
  readonly projectsLeft: number;
  readonly projectsDeleted: number;
  readonly schedulesStopped: number;
  readonly handoffsDeleted: number;
  readonly signalsDeleted: number;
}

const DEPARTURE_JOB = "account-deletion";

async function revokeHeldKeys(
  db: Firestore,
  uid: string,
  now: Date,
  labels: Set<string>,
): Promise<number> {
  const keys = await db
    .collection(RECORD_COLLECTIONS.agentKeys)
    .where("holderId", "==", uid)
    .get();
  let revoked = 0;
  for (const doc of keys.docs) {
    labels.add(String(doc.get("label")));
    if (!doc.get("revokedAt")) {
      await doc.ref.update({ revokedAt: now.toISOString() });
      revoked += 1;
    }
  }
  return revoked;
}

/**
 * Everything the record holds for one account, undone. Its keys stop
 * working, it leaves every project (a project left without an owner is
 * archived and made private; one nobody else is on is deleted), its
 * schedules stop, and what was handed to it or waiting as news for it goes.
 * Safe to run again after a partial failure.
 */
export async function leaveProjectRecords(
  db: Firestore,
  uid: string,
  now: Date,
): Promise<RecordDeparture> {
  // Sign-in codes not yet traded go first, so none becomes a key after this.
  const codes = await db
    .collection(RECORD_COLLECTIONS.oauthCodes)
    .where("holderId", "==", uid)
    .get();
  await Promise.all(codes.docs.map((doc) => doc.ref.delete()));
  const labels = new Set<string>();
  let keysRevoked = await revokeHeldKeys(db, uid, now, labels);

  const runs = await db
    .collection(RECORD_COLLECTIONS.runs)
    .where("memberIds", "array-contains", uid)
    .get();
  let schedulesStopped = 0;
  for (const doc of runs.docs) {
    const run = recordRunSchema.safeParse(doc.data()).data;
    if (!run) {
      continue;
    }
    const theirs = holderOf(run.requestedBy) === uid;
    if (theirs && run.every) {
      schedulesStopped += 1;
    }
    const memberIds = run.memberIds.filter((id) => id !== uid);
    await doc.ref.update(
      theirs ? { memberIds, every: null, nextAt: null } : { memberIds },
    );
  }

  const projects = await db
    .collection(RECORD_COLLECTIONS.projects)
    .where("memberIds", "array-contains", uid)
    .get();
  let projectsLeft = 0;
  let projectsDeleted = 0;
  for (const doc of projects.docs) {
    const alone = await db.runTransaction(async (tx) => {
      const project = await loadProject(db, doc.id, tx);
      if (!project.members[uid]) {
        return false;
      }
      const kept = withoutPerson(project, uid);
      if (!kept) {
        return true;
      }
      const next = recordProjectSchema.parse({
        ...kept,
        updatedAt: now.toISOString(),
        revision: project.revision + 1,
      });
      tx.set(projectRef(db, project.id), next);
      writeInternalEvent(
        tx,
        db,
        project.id,
        { kind: "system", job: DEPARTURE_JOB },
        now,
        "project",
        next.status === "archived" && project.status !== "archived"
          ? "Someone left; with no owner left, this project is archived"
          : "Someone left this project",
        `rev${next.revision}`,
      );
      return false;
    });
    if (alone) {
      await deleteProjectTree(db, doc.id);
      projectsDeleted += 1;
    } else {
      projectsLeft += 1;
    }
  }

  const handed = await db
    .collection(RECORD_COLLECTIONS.inbox)
    .where("holderId", "==", uid)
    .get();
  // Asking to work on someone's project ends with the account.
  const asked = await db
    .collection(RECORD_COLLECTIONS.joins)
    .where("uid", "==", uid)
    .get();
  const recipients = [
    `p:${uid}`,
    `a:${uid}:*`,
    ...[...labels].map((label) => `a:${uid}:${label}`),
  ];
  const news = await Promise.all(
    recipients.map((recipient) =>
      db
        .collection(RECORD_COLLECTIONS.signals)
        .where("recipient", "==", recipient)
        .get(),
    ),
  );
  const gone = [
    ...handed.docs,
    ...asked.docs,
    ...news.flatMap((snap) => snap.docs),
  ];
  for (let i = 0; i < gone.length; i += 400) {
    const batch = db.batch();
    for (const doc of gone.slice(i, i + 400)) {
      batch.delete(doc.ref);
    }
    await batch.commit();
  }
  // A code traded just before it was deleted above mints its key moments
  // later; this last pass switches that one off too.
  keysRevoked += await revokeHeldKeys(db, uid, now, labels);
  return {
    keysRevoked,
    projectsLeft,
    projectsDeleted,
    schedulesStopped,
    handoffsDeleted: handed.docs.length,
    signalsDeleted: gone.length - handed.docs.length,
  };
}

/** A project nobody else is on: its source claims first, then the whole tree. */
async function deleteProjectTree(db: Firestore, projectId: string) {
  const base = projectRef(db, projectId);
  const sources = await base.collection(RECORD_COLLECTIONS.sources).get();
  const keyRefs = sources.docs.flatMap((d) => {
    const source = recordSourceSchema.safeParse(d.data()).data;
    return source
      ? [db.collection(RECORD_COLLECTIONS.sourceKeys).doc(sha256(source.key))]
      : [];
  });
  const keySnaps = keyRefs.length ? await db.getAll(...keyRefs) : [];
  const batch = db.batch();
  for (const snap of keySnaps) {
    if (snap.exists && snap.get("projectId") === projectId) {
      batch.delete(snap.ref);
    }
  }
  await batch.commit();
  // What lives beside the project and names it goes with it.
  for (const name of [
    RECORD_COLLECTIONS.watches,
    RECORD_COLLECTIONS.recipes,
    RECORD_COLLECTIONS.outcomes,
    RECORD_COLLECTIONS.joins,
  ]) {
    const held = await db
      .collection(name)
      .where("projectId", "==", projectId)
      .get();
    for (const doc of held.docs) {
      await doc.ref.delete();
    }
  }
  await db.recursiveDelete(base);
}

/* Reading public sources: what GitHub and a project's own site say. */

/** A source's own adapter writing what it read: `sourceStandsBehind` counts it. */
export function sourceAdapterGrant(
  uid: string,
  projectId: string,
  sourceId: string,
  adapter: "github" | "site",
): ActorGrant {
  return {
    actor: { kind: "source", sourceId, adapter },
    principalId: uid,
    scopes: ["read", "record"],
    projectIds: [projectId],
  };
}

/** A project's attached sources, for someone who may read it. */
export async function readProjectSources(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
): Promise<{ project: RecordProject; sources: RecordSource[] }> {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "read");
  const snap = await projectRef(db, projectId)
    .collection(RECORD_COLLECTIONS.sources)
    .get();
  return {
    project,
    sources: snap.docs.flatMap((d) => {
      const source = recordSourceSchema.safeParse(d.data()).data;
      return source ? [source] : [];
    }),
  };
}

/** Facts a source showed that are words, not numbers or events: language, license, a price. */
const SOURCE_FACTS = "recordFacts";
/** Repositories offered to a person to add with one tap, one document per person. */
const REPO_CANDIDATES = "recordRepoCandidates";
/** Where the nightly read of every source left off. */
const READ_CURSORS = "recordReadCursors";

const factLineSchema = z.object({
  name: z.string().min(1).max(60),
  text: z.string().min(1).max(400),
  source: z.string().min(1).max(2048),
});
const sourceFactsSchema = z.object({
  sourceId: z.string(),
  kind: z.enum(["repo", "site"]),
  readAt: z.string(),
  lines: z.array(factLineSchema).max(40),
  picture: z
    .object({ url: z.string().max(2048), source: z.string().max(2048) })
    .nullable(),
  /** The last numbers recorded as measures, so a night only writes a change. */
  values: z.record(z.string(), z.number()).default({}),
});
export type FactLine = z.infer<typeof factLineSchema>;
export type SourceFacts = z.infer<typeof sourceFactsSchema>;

export async function writeSourceFacts(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  facts: SourceFacts,
): Promise<void> {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "record");
  await child(db, projectId, SOURCE_FACTS, facts.sourceId).set(
    sourceFactsSchema.parse(facts),
  );
}

/**
 * What each source showed in words, every line with its address. These are
 * public sources' own answers; the caller decides who may see the project.
 */
export async function readProjectFacts(
  db: Firestore,
  projectId: string,
): Promise<SourceFacts[]> {
  const snap = await projectRef(db, projectId).collection(SOURCE_FACTS).get();
  return snap.docs.flatMap((d) => {
    const facts = sourceFactsSchema.safeParse(d.data()).data;
    return facts ? [facts] : [];
  });
}

const repoCandidateSchema = z.object({
  fullName: z.string().min(3).max(200),
  name: z.string().min(1).max(120),
  url: z.string().max(400),
  commits30d: z.number().int().nonnegative().nullable(),
  pushedAt: z.string().nullable(),
});
const repoCandidatesSchema = z.object({
  login: z.string(),
  readAt: z.string(),
  candidates: z.array(repoCandidateSchema).max(100),
});
export type RepoCandidate = z.infer<typeof repoCandidateSchema>;

export async function saveRepoCandidates(
  db: Firestore,
  uid: string,
  value: z.infer<typeof repoCandidatesSchema>,
): Promise<void> {
  await db
    .collection(REPO_CANDIDATES)
    .doc(uid)
    .set(repoCandidatesSchema.parse(value));
}

export async function loadRepoCandidates(
  db: Firestore,
  uid: string,
): Promise<z.infer<typeof repoCandidatesSchema> | null> {
  const snap = await db.collection(REPO_CANDIDATES).doc(uid).get();
  return snap.exists
    ? (repoCandidatesSchema.safeParse(snap.data()).data ?? null)
    : null;
}

/** Which of these repositories already belong to a project, by full name. */
export async function attachedRepos(
  db: Firestore,
  fullNames: readonly string[],
): Promise<Set<string>> {
  if (fullNames.length === 0) {
    return new Set();
  }
  const refs = fullNames.map((name) =>
    db
      .collection(RECORD_COLLECTIONS.sourceKeys)
      .doc(sha256(sourceKey("repo", name))),
  );
  const snaps = await db.getAll(...refs);
  return new Set(fullNames.filter((_, index) => snaps[index]?.exists));
}

/** Every project with a repository or a site attached, oldest id first. */
export async function listReadableProjectIds(db: Firestore): Promise<string[]> {
  const snap = await db.collection(RECORD_COLLECTIONS.sourceKeys).get();
  const ids = new Set<string>();
  for (const doc of snap.docs) {
    const key = String(doc.get("key") ?? "");
    if (key.startsWith("repo:github.com/") || key.startsWith("site:")) {
      ids.add(String(doc.get("projectId")));
    }
  }
  return [...ids].sort();
}

export async function readCursor(
  db: Firestore,
  name: string,
): Promise<string | null> {
  const snap = await db.collection(READ_CURSORS).doc(name).get();
  return (
    z.object({ after: z.string().nullable() }).safeParse(snap.data()).data
      ?.after ?? null
  );
}

export async function saveReadCursor(
  db: Firestore,
  name: string,
  after: string | null,
  now: Date,
): Promise<void> {
  await db
    .collection(READ_CURSORS)
    .doc(name)
    .set({ after, at: now.toISOString() });
}

/**
 * An owner deletes a project: its sources (so they can be attached again),
 * events, open items, watches, what was handed to anyone and what any source
 * showed. A person's act, never a key's; viewers can't.
 */
export async function deleteProject(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
): Promise<void> {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "members");
  if (project.members[grant.principalId] !== "owner") {
    throw new RecordRuleBroken("forbidden", "Only an owner deletes a project");
  }
  const handed = await db
    .collection(RECORD_COLLECTIONS.inbox)
    .where("projectId", "==", projectId)
    .get();
  const links = await db
    .collection(RECORD_COLLECTIONS.shareLinks)
    .where("projectId", "==", projectId)
    .get();
  const gone = [...handed.docs, ...links.docs];
  for (let i = 0; i < gone.length; i += 400) {
    const batch = db.batch();
    for (const doc of gone.slice(i, i + 400)) {
      batch.delete(doc.ref);
    }
    await batch.commit();
  }
  await deleteProjectTree(db, projectId);
}

/**
 * The events recorded on a project since a moment, newest first, up to a
 * bound: a week's activity read whole, not cut at the brief's recent window.
 * The caller has already authorized the read.
 */
export async function readEventsSince(
  db: Firestore,
  projectId: string,
  since: string,
  limit: number,
): Promise<RecordEvent[]> {
  const snap = await projectRef(db, projectId)
    .collection(RECORD_COLLECTIONS.events)
    .where("recordedAt", ">=", since)
    .orderBy("recordedAt", "desc")
    .limit(limit)
    .get();
  return snap.docs.map((d) => recordEventSchema.parse(d.data()));
}

/**
 * The newest event of one superseding kind per writer (each person's Next),
 * however long ago it was recorded. The caller has already authorized the read.
 */
export async function readLatestOfKind(
  db: Firestore,
  projectId: string,
  kind: RecordEvent["kind"],
): Promise<RecordEvent[]> {
  const snap = await projectRef(db, projectId)
    .collection(RECORD_COLLECTIONS.latest)
    .where("kind", "==", kind)
    .limit(500)
    .get();
  return snap.docs.map((d) => recordEventSchema.parse(d.data()));
}

const CLAIM_SETTLE_MS = 60_000;
const claimSchema = z.object({
  by: z.string(),
  at: z.string(),
  loopId: z.string().nullable(),
});

/**
 * One holder per key on a project, whoever asks: the first person to claim it
 * holds it until the item they made is no longer open. A claim still being
 * made (no item yet) holds for a minute, so a crashed claim frees itself.
 * Returns "mine" when the caller may go on (a fresh claim, or their own),
 * with the item they already hold, if any; "taken" when someone else holds it.
 */
export async function claimOnProject(
  db: Firestore,
  projectId: string,
  key: string,
  by: string,
  now: Date,
): Promise<
  | {
      readonly state: "mine";
      readonly loopId: string | null;
      /** When this claim was made: what names the item it makes. */
      readonly at: string;
    }
  | { readonly state: "taken" }
> {
  const ref = child(db, projectId, RECORD_COLLECTIONS.state, `claim:${key}`);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const held = snap.exists ? claimSchema.safeParse(snap.data()) : null;
    if (held?.success) {
      const { by: holder, loopId, at: heldAt } = held.data;
      if (loopId) {
        const loop = await tx.get(
          child(db, projectId, RECORD_COLLECTIONS.loops, loopId),
        );
        const open =
          loop.exists &&
          ["open", "claimed"].includes(String(loop.get("state")));
        if (open) {
          return holder === by
            ? { state: "mine" as const, loopId, at: heldAt }
            : { state: "taken" as const };
        }
      } else if (
        now.getTime() - Date.parse(String(snap.get("at"))) <
        CLAIM_SETTLE_MS
      ) {
        return holder === by
          ? {
              state: "mine" as const,
              loopId: null,
              at: heldAt,
            }
          : { state: "taken" as const };
      }
    }
    const at = now.toISOString();
    tx.set(ref, { by, at, loopId: null });
    return { state: "mine" as const, loopId: null, at };
  });
}

/** The item a claim made: it holds the key until that item closes. */
export async function settleClaim(
  db: Firestore,
  projectId: string,
  key: string,
  loopId: string,
): Promise<void> {
  await child(db, projectId, RECORD_COLLECTIONS.state, `claim:${key}`).set(
    { loopId },
    { merge: true },
  );
}

/** A claim that failed before it made its item lets go at once. */
export async function dropClaim(
  db: Firestore,
  projectId: string,
  key: string,
  by: string,
): Promise<void> {
  const ref = child(db, projectId, RECORD_COLLECTIONS.state, `claim:${key}`);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists && snap.get("by") === by && !snap.get("loopId")) {
      tx.delete(ref);
    }
  });
}
