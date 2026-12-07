import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";

import {
  EVENT_KIND_RULES,
  agentKeySchema,
  recordEventSchema,
  recordLoopSchema,
  recordProjectSchema,
  recordSourceSchema,
  type Actor,
  type AgentKey,
  type EventInput,
  type LoopAction,
  type RecordEvent,
  type RecordLoop,
  type RecordProject,
  type RecordSource,
  type SourceKind,
} from "@buffalo/schema";
import type {
  DocumentReference,
  Firestore,
  Transaction,
} from "firebase-admin/firestore";

import {
  authorize,
  changeMembers,
  claimLoop,
  closeLoop,
  contentHash,
  foldState,
  planEvent,
  RecordRuleBroken,
  releaseLoop,
  sha256,
  sourceKey,
  storedEventId,
  type ActorGrant,
  type ProjectState,
} from "./core";

/**
 * The only module that touches project-record storage. Collection names are
 * prefixed so collection-group queries elsewhere (projects, events) never
 * pick these documents up.
 */
export const RECORD_COLLECTIONS = Object.freeze({
  projects: "projectRecords",
  sources: "recordSources",
  events: "recordEvents",
  loops: "recordLoops",
  latest: "recordLatest",
  state: "recordState",
  sourceKeys: "recordSourceKeys",
  agentKeys: "recordAgentKeys",
  cursors: "recordCursors",
});

const STATE_FRESH_MS = 5 * 60_000;
/** Bump when foldState changes meaning, so cached states from before a deploy refold. */
const FOLD_VERSION = 4;
const RECENT_EVENTS = 200;

function projectRef(db: Firestore, projectId: string) {
  return db.collection(RECORD_COLLECTIONS.projects).doc(projectId);
}
function child(
  db: Firestore,
  projectId: string,
  collection: string,
  id: string,
) {
  return projectRef(db, projectId).collection(collection).doc(id);
}

/** Reads a project, inside `tx` when one is given. (No duck-typing: the app's
 * Firestore is a lazy proxy that answers no `in` checks.) */
async function loadProject(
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
  },
  now: Date,
): Promise<RecordProject> {
  return db.runTransaction(async (tx) => {
    const project = await loadProject(db, projectId, tx);
    authorize(
      grant,
      project,
      patch.visibility !== undefined ? "publish" : "manage",
    );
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

function writeInternalEvent(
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
  return db.runTransaction(async (tx) => {
    const project = await loadProject(db, projectId, tx);
    authorize(grant, project, "record");
    if (project.status === "archived") {
      throw new RecordRuleBroken("conflict", "This project is archived");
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
        tx.set(
          child(db, projectId, RECORD_COLLECTIONS.loops, loop.id),
          closeLoop(loop, grant.actor, now, "done", [plan.event.id]),
        );
      }
      if (plan.event.supersedeKey) {
        const ref = child(
          db,
          projectId,
          RECORD_COLLECTIONS.latest,
          sha256(plan.event.supersedeKey).slice(0, 40),
        );
        if ((latestAt.get(ref.id) ?? "") < plan.event.at) {
          tx.set(ref, plan.event);
          latestAt.set(ref.id, plan.event.at);
        }
      }
      recorded.set(plan.event.id, {
        id: plan.event.id,
        clientId: "",
        outcome: "recorded",
        loopId: plan.event.loopId,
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
}

export async function actOnLoop(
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
    const next =
      action.action === "claim"
        ? claimLoop(loop, grant.actor, now, action.minutes)
        : action.action === "release"
          ? releaseLoop(loop, grant.actor, now)
          : closeLoop(loop, grant.actor, now, action.outcome, action.evidence);
    tx.set(ref, recordLoopSchema.parse(next));
    writeInternalEvent(
      tx,
      db,
      projectId,
      grant.actor,
      now,
      "loop",
      `${action.action === "close" ? `Closed (${action.outcome})` : action.action === "claim" ? "Claimed" : "Released"}: ${loop.title}`.slice(
        0,
        280,
      ),
      `${loopId}:${next.revision}`,
      { loopId },
    );
    return next;
  });
}

export interface ProjectBrief {
  readonly project: RecordProject;
  readonly sources: readonly RecordSource[];
  readonly state: ProjectState;
  readonly openLoops: readonly RecordLoop[];
  readonly recent: readonly RecordEvent[];
  /** For a person: when they last looked, and how much others did since. */
  readonly seen: {
    readonly at: string | null;
    readonly newByOthers: number;
  } | null;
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
  const [parts, cursor] = await Promise.all([
    readParts(db, project, now),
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
  void projectRef(db, projectId)
    .collection(RECORD_COLLECTIONS.state)
    .doc("current")
    .set({
      state: parts.state,
      foldedAt: now.toISOString(),
      revision: project.revision,
      fold: FOLD_VERSION,
    })
    .catch(() => undefined);
  return { project, ...parts, seen };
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

export interface PortfolioRow {
  readonly project: Pick<
    RecordProject,
    "id" | "name" | "line" | "status" | "visibility" | "revision" | "memberIds"
  >;
  readonly state: ProjectState;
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
      if (!state) {
        state = (await readParts(db, project, now)).state;
        await cacheRef
          .set({
            state,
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
        },
        state,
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
  await base.delete();
  return { outcome: "deleted", documents: refs.length + 1 };
}
