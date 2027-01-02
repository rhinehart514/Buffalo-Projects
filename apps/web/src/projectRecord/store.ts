import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";

import {
  AGENT_SCOPE_SETS,
  EVENT_KIND_RULES,
  HANDOFF_LIMITS,
  handoffSchema,
  agentKeySchema,
  recordEventSchema,
  recordProjectSchema,
  recordSourceSchema,
  type AgentKey,
  type EventInput,
  type RecordEvent,
  type RecordProject,
  type RecordSource,
  type SourceConnector,
  type SourceKind,
  type BriefOp,
  changesCursorOf,
  isLiveChange,
  recordChangeOf,
  type ChangesResponse,
} from "@buffalo/schema";
import type { Firestore, Transaction } from "firebase-admin/firestore";
import { z } from "zod";

import { deleteAgentCalls } from "./agentCallStore";
import {
  child,
  findProject,
  loadProject,
  projectRef,
  RECORD_COLLECTIONS,
} from "./collectionsStore";
import {
  applyBriefOp,
  assertReads,
  authorize,
  assertMayChangePeople,
  changeMembers,
  isLeaving,
  limitedTo,
  type MembersChange,
  type TrendDay,
  contentHash,
  ownersNotes,
  planEvent,
  RecordRuleBroken,
  sha256,
  sourceKey,
  storedEventId,
  withoutPerson,
  type ActorGrant,
  type ProjectState,
  type PublicReader,
} from "./core";
import { storedEvent, writeInternalEvent } from "./eventLogStore";
import { evidenceWriter } from "./evidenceStore";
import { currentStates, foldNow, keepFold, readRecordMark } from "./foldStore";
import { forgetHandoffRulesOf, prepareSiteDown } from "./handoffRulesStore";
import { closeQuietAsk } from "./handoffs";
import {
  evidencePeople,
  forgetDeliveredOf,
  forgetHandoffsOf,
  handBackRevokedKey,
  planEvidence,
  readEvidenceWaiting,
  readOpenHandoffs,
  writeEvidence,
  writeLeavingHandoffs,
} from "./handoffStore";
import { prepareMembers } from "./membersStore";
import { deleteProjectTree } from "./projectTreeStore";
import { forgetBoardGrants, leaveSharedBoards } from "./sharedBoardsStore";
import { holderOfKey, holdersOf } from "./sourceHolderStore";
import {
  githubOwnerOf,
  mayWait,
  needsProof,
  proofCodeFrom,
  waitingRepoRef,
  waitsOnProof,
} from "./sourceProofStore";
import {
  deleteHolderSourceSecrets,
  endKeys,
  sourceSecretIn,
  type HeldKey,
} from "./sourceSecretStore";
import { readStarters, starterIn } from "./starterStore";
import { forgetTeamValues, teamPlaceIn } from "./teamPlaceStore";

import { counted } from "@/lib/counted";

export { child, loadProject, projectRef, RECORD_COLLECTIONS };

/**
 * Who may start a project. A person, a key that manages projects, or a key
 * that records with no project limit: it starts a private, active project
 * owned by the key's own person, never anyone else's. Only a person or a
 * managing key starts one paused or archived.
 */
export function assertCanStart(
  grant: ActorGrant,
  status: RecordProject["status"],
): void {
  if (grant.scopes === "person" || grant.scopes.includes("manage")) {
    return;
  }
  if (
    !grant.scopes.includes("record") ||
    grant.projectIds !== null ||
    status !== "active"
  ) {
    throw new RecordRuleBroken("forbidden", "This key cannot create projects");
  }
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
    clientId?: string | undefined;
  },
  now: Date,
): Promise<RecordProject> {
  assertCanStart(grant, input.status);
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
      return ownersNotes(project);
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

/**
 * What changes, and what the writer saw first: the whole record's revision,
 * or the very fields being changed, so a change elsewhere on the project
 * doesn't refuse it and one to the same words always does.
 */
type ProjectPatch = Partial<
  Pick<RecordProject, "name" | "line" | "status" | "visibility">
> &
  (
    | { readonly expectedRevision: number; readonly seen?: undefined }
    | {
        readonly expectedRevision?: undefined;
        readonly seen: Partial<Pick<RecordProject, "name" | "line" | "status">>;
      }
  );

/** Whether someone changed what this patch is about since its writer read it. */
function movedOn(project: RecordProject, patch: ProjectPatch): boolean {
  if (patch.seen === undefined) {
    return project.revision !== patch.expectedRevision;
  }
  const { seen } = patch;
  return (["name", "line", "status"] as const).some(
    (field) =>
      patch[field] !== undefined &&
      // Already what they want: there is nothing of anyone's to lose.
      project[field] !== patch[field] &&
      project[field] !== seen[field],
  );
}

export async function updateProject(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  patch: ProjectPatch,
  now: Date,
): Promise<RecordProject> {
  return db.runTransaction(async (tx) => {
    const project = await loadProject(db, projectId, tx);
    authorize(
      grant,
      project,
      patch.visibility !== undefined ? "publish" : "manage",
    );
    // Pausing or archiving changes what agents may touch: a person's call.
    if (patch.status !== undefined && grant.actor.kind === "agent") {
      throw new RecordRuleBroken(
        "forbidden",
        "Only a person changes a project's status; record a note saying why it should change",
      );
    }
    if (movedOn(project, patch)) {
      throw new RecordRuleBroken(
        "conflict",
        "The project changed; read it again",
      );
    }
    // Moving it to the back burner answers the quiet rule's ask.
    const quietAsks =
      patch.status === "paused" && project.status !== "paused"
        ? (
            await tx.get(
              db
                .collection(RECORD_COLLECTIONS.handoffs)
                .where("projectId", "==", projectId)
                .where("open", "==", true)
                .limit(HANDOFF_LIMITS.openPerProject),
            )
          ).docs.flatMap((doc) => {
            const handoff = handoffSchema.safeParse(doc.data()).data;
            const closed = handoff
              ? closeQuietAsk(
                  handoff,
                  { kind: "back-burner", by: grant.actor },
                  now,
                )
              : null;
            return closed ? [{ ref: doc.ref, closed }] : [];
          })
        : [];
    const { expectedRevision: _, seen: __, ...fields } = patch;
    const next = recordProjectSchema.parse({
      ...project,
      ...Object.fromEntries(
        Object.entries(fields).filter(([, v]) => v !== undefined),
      ),
      updatedAt: now.toISOString(),
      revision: project.revision + 1,
    });
    tx.set(projectRef(db, projectId), next);
    for (const { ref, closed } of quietAsks) {
      tx.set(ref, closed);
    }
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
    return ownersNotes(next);
  });
}

/**
 * Who is on a project: any owner adds someone, anyone leaves, and only the
 * person who started it takes someone else off. A person's act, never a key's.
 * Someone its team keeps on it can't come off alone: whoever started it takes
 * the project out of the team first, and when they aren't on that team, so
 * can't see it, taking someone off takes the project out with them.
 */
export async function changeProjectMembers(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  change: MembersChange,
  now: Date,
): Promise<RecordProject> {
  let ended: readonly HeldKey[] = [];
  let outOfTeam = false;
  const changed = await db.runTransaction(async (tx) => {
    outOfTeam = false;
    const project = await loadProject(db, projectId, tx);
    const leaving =
      grant.actor.kind === "person" && isLeaving(change, grant.principalId);
    authorize(grant, project, leaving ? "read" : "members");
    const starter = await starterIn(tx, db, project);
    assertMayChangePeople(project, change, grant.principalId, starter.uid);
    const team = change.remove?.length
      ? await teamPlaceIn(tx, db, projectId)
      : null;
    for (const uid of change.remove ?? []) {
      if (team && project.members[uid] && (await team.has(uid))) {
        if (!leaving && !(await team.has(grant.principalId))) {
          outOfTeam = true;
          break;
        }
        throw new RecordRuleBroken(
          "conflict",
          leaving
            ? "You’re on this project’s team. Leave the team, or take the project out of it, first"
            : "They’re on this project’s team. Take them off the team, or the project out of it, first",
        );
      }
    }
    // Out of the team, everyone it had put on the project comes off too.
    const withTeam = outOfTeam
      ? (team?.granted ?? []).filter(
          (uid) => project.members[uid] === "contributor",
        )
      : [];
    const remove = [...new Set([...(change.remove ?? []), ...withTeam])];
    const members = changeMembers(project, { ...change, remove });
    const { write, held } = await prepareMembers(tx, db, project, members, [
      ...Object.keys(change.add ?? {}),
      ...remove,
    ]);
    ended = held;
    if (outOfTeam) {
      team?.release();
    }
    return ownersNotes(
      write(
        grant.actor,
        now,
        leaving
          ? "Someone left this project"
          : "Changed who is on this project",
      ),
    );
  });
  await endKeys(ended);
  if (outOfTeam) {
    await forgetTeamValues(db, projectId);
  }
  return changed;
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
  const pending = await waitsOnProof(db, grant, input.kind, input.ref);
  return db.runTransaction(async (tx) => {
    const project = await loadProject(db, projectId, tx);
    authorize(grant, project, "sources");
    const claimed = await tx.get(keyRef);
    const holder = await holderOfKey(db, key, tx);
    if (holder) {
      if (holder.projectId === projectId) {
        return holder.source;
      }
      // Never reveal another Project's id to someone outside it.
      throw new RecordRuleBroken(
        "taken",
        needsProof(input.kind, input.ref)
          ? "Someone confirmed that address on their project first, so it can’t be added here"
          : "That source already belongs to another project",
      );
    }
    const id = sha256(key).slice(0, 32);
    const sourceRef = child(db, projectId, RECORD_COLLECTIONS.sources, id);
    if (pending) {
      // Not confirmed yet: kept on this project only, holding no address,
      // so anyone else can still add it and whoever confirms first keeps it.
      const waiting = await tx.get(sourceRef);
      if (waiting.exists) {
        return recordSourceSchema.parse(waiting.data());
      }
    }
    const source = recordSourceSchema.parse({
      id,
      projectId,
      kind: input.kind,
      key,
      label: input.label?.trim() || input.ref.trim().slice(0, 120),
      url: /^https?:\/\//u.test(input.ref.trim()) ? input.ref.trim() : null,
      countsPublicly: input.countsPublicly,
      attachedBy: grant.actor,
      attachedAt: now.toISOString(),
      proof: pending
        ? { code: proofCodeFrom(randomBytes(6)), askedAt: now.toISOString() }
        : undefined,
    });
    if (!source.proof) {
      delete source.proof;
    }
    if (!pending) {
      const claim = { key, projectId, sourceId: source.id };
      // A claim whose project or source is gone is written over.
      if (claimed.exists) {
        tx.set(keyRef, claim);
      } else {
        tx.create(keyRef, claim);
      }
    }
    if (githubOwnerOf(key)) {
      // Waiting, it is still read each night; shown to be theirs since, it
      // holds its address and the note goes.
      const waitingRef = waitingRepoRef(db, key, projectId);
      if (pending) {
        tx.set(waitingRef, { key, projectId, sourceId: source.id });
      } else {
        tx.delete(waitingRef);
      }
    }
    evidenceWriter(tx, db, projectId).set("sources", id, source);
    writeInternalEvent(
      tx,
      db,
      projectId,
      grant.actor,
      now,
      "source",
      pending
        ? input.kind === "repo"
          ? `Attached ${source.label}: read, not shown to be theirs yet`
          : `Attached ${source.label}, not confirmed yet`
        : `Attached ${source.label}`,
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
  const ended = await db.runTransaction(async (tx) => {
    const project = await loadProject(db, projectId, tx);
    authorize(grant, project, "sources");
    const ref = child(db, projectId, RECORD_COLLECTIONS.sources, sourceId);
    const snap = await tx.get(ref);
    if (!snap.exists) {
      return null;
    }
    const source = recordSourceSchema.parse(snap.data());
    const keyRef = db
      .collection(RECORD_COLLECTIONS.sourceKeys)
      .doc(sha256(source.key));
    // An unconfirmed source holds no address: another project's stays.
    const claimed = await tx.get(keyRef);
    const held = await sourceSecretIn(tx, db, sourceId);
    if (claimed.exists && claimed.get("projectId") === projectId) {
      tx.delete(keyRef);
    }
    tx.delete(waitingRepoRef(db, source.key, projectId));
    const write = evidenceWriter(tx, db, projectId);
    write.delete("sources", sourceId);
    // What it showed goes with it: a private repository's titles and logins.
    write.delete("facts", sourceId);
    // A key brought for this source is withdrawn with it.
    tx.delete(held.ref);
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
    return held;
  });
  if (ended) {
    await endKeys([ended]);
  }
}

export interface RecordResult {
  readonly id: string;
  readonly clientId: string;
  readonly outcome: "recorded" | "duplicate";
}

/**
 * Append events in one transaction. A retry with the same clientId and the
 * same content is a no-op; the same clientId with different content is a
 * conflict.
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
    const sourceSnaps = sourceIds.length
      ? await tx.getAll(
          ...sourceIds.map((id) =>
            child(db, projectId, RECORD_COLLECTIONS.sources, id),
          ),
        )
      : [];
    const sources = new Map<string, RecordSource>();
    for (const snap of sourceSnaps) {
      if (snap.exists) {
        sources.set(snap.id, recordSourceSchema.parse(snap.data()));
      }
    }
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
    const events = fresh.map((input) =>
      planEvent({
        projectId,
        actor: grant.actor,
        event: input,
        now,
        sources,
      }),
    );
    const latestRefs = events
      .filter((event) => event.supersedeKey)
      .map((event) =>
        child(
          db,
          projectId,
          RECORD_COLLECTIONS.latest,
          sha256(event.supersedeKey!).slice(0, 40),
        ),
      );
    const latestSnaps = latestRefs.length ? await tx.getAll(...latestRefs) : [];
    const latestAt = new Map(
      latestSnaps.map((snap) => [
        snap.id,
        snap.exists ? String(snap.get("at")) : "",
      ]),
    );
    // Only what a source's own reader writes closes a handoff.
    const actor = grant.actor;
    const evidence =
      actor.kind === "source"
        ? planEvidence(
            await readEvidenceWaiting(
              db,
              tx,
              projectId,
              new Set([actor.sourceId]),
            ),
            events.filter((event) => event.sourceId === actor.sourceId),
            now,
          )
        : [];
    const evidenceNames = await evidencePeople(evidence);
    // A rule turned on by the team's owner opens an ask from a failing site check.
    const siteDown = await prepareSiteDown(
      db,
      tx,
      project,
      actor,
      events,
      sources,
      now,
    );

    const write = evidenceWriter(tx, db, projectId);
    for (const event of events) {
      write.create("events", event.id, recordEventSchema.parse(event));
      if (event.supersedeKey) {
        const id = sha256(event.supersedeKey).slice(0, 40);
        if ((latestAt.get(id) ?? "") < event.at) {
          write.set("latest", id, event);
          latestAt.set(id, event.at);
        }
      }
    }
    writeEvidence(tx, db, evidence, project.name, evidenceNames, now);
    siteDown?.(tx);
    return inputs.map((input, index) => ({
      id: ids[index]!,
      clientId: input.clientId,
      outcome: existing[index]!.exists ? "duplicate" : "recorded",
    }));
  });
}

/**
 * What a source's own reader corrects about totals it gave before: one that
 * moved (a refund came in) is written again, one it no longer gives goes.
 * `covers` is every clientId the read asked about; only this source's own
 * events can be named by them. New ones are left for `recordEvents`.
 */
export async function correctEvents(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  covers: readonly string[],
  inputs: readonly EventInput[],
  now: Date,
): Promise<number> {
  const { actor } = grant;
  if (actor.kind !== "source") {
    throw new RecordRuleBroken(
      "forbidden",
      "Only a source corrects its totals",
    );
  }
  if (covers.length === 0) {
    return 0;
  }
  const said = new Map(inputs.map((input) => [input.clientId, input]));
  return db.runTransaction(async (tx) => {
    const project = await loadProject(db, projectId, tx);
    authorize(grant, project, "record");
    if (project.status === "archived") {
      throw new RecordRuleBroken("conflict", "This project is archived");
    }
    const sourceSnap = await tx.get(
      child(db, projectId, RECORD_COLLECTIONS.sources, actor.sourceId),
    );
    if (!sourceSnap.exists) {
      return 0; // Removed while it was being read.
    }
    const sources = new Map([
      [actor.sourceId, recordSourceSchema.parse(sourceSnap.data())],
    ]);
    const kept = await tx.getAll(
      ...covers.map((clientId) =>
        child(
          db,
          projectId,
          RECORD_COLLECTIONS.events,
          storedEventId(projectId, actor, clientId),
        ),
      ),
    );
    const write = evidenceWriter(tx, db, projectId);
    let corrected = 0;
    kept.forEach((snap, index) => {
      if (!snap.exists) {
        return;
      }
      const input = said.get(covers[index]!);
      if (!input) {
        write.delete("events", snap.id);
        corrected += 1;
      } else if (snap.get("contentHash") !== contentHash(input)) {
        const event = planEvent({
          projectId,
          actor,
          event: input,
          now,
          sources,
        });
        write.set("events", snap.id, recordEventSchema.parse(event));
        corrected += 1;
      }
    });
    return corrected;
  });
}

/**
 * Change a project's brief: the owners' notes. Only a person writes a line,
 * and a kept change moves the version the release before 12/12 reads.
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
    authorize(grant, project, "manage");
    if (project.brief.version !== op.expectedVersion) {
      throw new RecordRuleBroken(
        "conflict",
        "The notes changed since you read them; read them again",
      );
    }
    const { brief, summary } = applyBriefOp(
      project.brief,
      op,
      grant.actor,
      now,
      () => randomUUID().replace(/-/gu, "").slice(0, 20),
    );
    const next = recordProjectSchema.parse({
      ...project,
      brief,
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
      summary.slice(0, 280),
      `brief${brief.version}`,
    );
    return ownersNotes(next);
  });
}

export interface ProjectBrief {
  readonly project: RecordProject;
  readonly sources: readonly RecordSource[];
  readonly state: ProjectState;
  readonly recent: readonly RecordEvent[];
  /** Recorded days, oldest first. */
  readonly trend: readonly TrendDay[];
  /** For a person: when they last looked, and how much others did since. */
  readonly seen: {
    readonly at: string | null;
    readonly newByOthers: number;
  } | null;
}

export async function readBrief(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  now: Date,
): Promise<ProjectBrief> {
  const [project, mark] = await Promise.all([
    loadProject(db, projectId),
    readRecordMark(db, projectId),
  ]);
  authorize(grant, project, "read");
  const [{ parts, fold }, cursor] = await Promise.all([
    foldNow(db, project, now),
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
  void keepFold(db, project.id, fold, mark);
  return { project: ownersNotes(project), ...parts, seen };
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
    .map((d) => storedEvent(d.data()));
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
  return readChangesAfterCheck(db, projectId, options);
}

/** readChanges for a project the caller was already let read. */
export async function readChangesAfterCheck(
  db: Firestore,
  projectId: string,
  options: { since: string | undefined; limit: number; now: Date },
): Promise<ChangesResponse> {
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
    .map((d) => storedEvent(d.data()));
  const more = snap.docs.length > options.limit;
  const last = page.at(-1);
  // Paging through a backlog moves on page by page; once caught up, the
  // cursor stops at the settle line so the last minute is read again.
  const cursor =
    more && last ? changesCursorOf(last) : laterCursor(options.since, settled);
  return {
    changes: page.filter(isLiveChange).map(recordChangeOf),
    cursor,
    more,
  };
}

function laterCursor(a: string, b: string): string {
  const time = (cursor: string) => cursor.slice(0, cursor.lastIndexOf("~"));
  return time(a) >= time(b) ? a : b;
}

export interface PortfolioRow {
  readonly project: Pick<
    RecordProject,
    "id" | "name" | "line" | "status" | "visibility" | "revision" | "memberIds"
  >;
  readonly state: ProjectState;
  /** Recorded days, oldest first; a quiet day has none. */
  readonly trend: readonly TrendDay[];
}

/** Every project a person is on, by name; nothing folded. */
export async function projectsOf(
  db: Firestore,
  uid: string,
): Promise<RecordProject[]> {
  const snap = await db
    .collection(RECORD_COLLECTIONS.projects)
    .where("memberIds", "array-contains", uid)
    .limit(1000)
    .get();
  return snap.docs
    .flatMap((d) => {
      const project = recordProjectSchema.safeParse(d.data()).data;
      return project ? [project] : [];
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Every project an actor can reach, each with its state now. */
export async function readPortfolio(
  db: Firestore,
  grant: ActorGrant,
  now: Date,
): Promise<PortfolioRow[]> {
  assertReads(grant);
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
  const states = await currentStates(db, projects, now);
  const rows = projects.flatMap((project): PortfolioRow[] => {
    const current = states.get(project.id);
    return current
      ? [
          {
            project: {
              id: project.id,
              name: project.name,
              line: project.line,
              status: project.status,
              visibility: project.visibility,
              revision: project.revision,
              memberIds: project.memberIds,
            },
            state: current.state,
            trend: current.trend.slice(-60),
          },
        ]
      : [];
  });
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

/** A person's own key while it is switched on, read inside a write. */
export async function liveAgentKeyIn(
  tx: Transaction,
  db: Firestore,
  holderId: string,
  keyId: string,
): Promise<AgentKey | null> {
  const key = agentKeySchema.safeParse(
    (
      await tx.get(db.collection(RECORD_COLLECTIONS.agentKeys).doc(keyId))
    ).data(),
  ).data;
  return key && key.holderId === holderId && !key.revokedAt ? key : null;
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
  // Work handed to the key goes to the person who held it.
  await handBackRevokedKey(db, keyId, now);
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
  return grantOf(key.data);
}

const grantOf = (key: AgentKey): ActorGrant => ({
  actor: {
    kind: "agent",
    keyId: key.id,
    holderId: key.holderId,
    label: key.label,
  },
  principalId: key.holderId,
  scopes: key.scopes,
  projectIds: key.projectIds,
});

/**
 * What a key may do right now, for something it asked for earlier. Null once
 * it is revoked or gone. No secret is checked: never call it with an id that
 * came from a request.
 */
export async function grantOfKey(
  db: Firestore,
  keyId: string,
): Promise<ActorGrant | null> {
  const snap = await db
    .collection(RECORD_COLLECTIONS.agentKeys)
    .doc(keyId)
    .get();
  const key = agentKeySchema.safeParse(snap.data());
  return key.success && !key.data.revokedAt ? grantOf(key.data) : null;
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
    scopes: AGENT_SCOPE_SETS.system,
    projectIds: null,
  };
}

/**
 * The project a source belongs to, if the caller can see it. A key limited to
 * other projects is told what a stranger is, never that it is its person's.
 */
export async function findProjectBySource(
  db: Firestore,
  grant: ActorGrant,
  kind: SourceKind,
  ref: string,
): Promise<{ project: RecordProject; source: RecordSource } | null> {
  const key = sourceKey(kind, ref);
  const holder = await holderOfKey(db, key);
  if (!holder) {
    return mayWait(kind, ref) ? findUnconfirmed(db, grant, key) : null;
  }
  const project = await findProject(db, holder.projectId);
  if (
    !project ||
    !project.members[grant.principalId] ||
    !reaches(grant, project.id)
  ) {
    return null;
  }
  authorize(grant, project, "read");
  return { project, source: holder.source };
}

/** This person's own projects waiting on proof for this address. */
export async function unconfirmedCopies(
  db: Firestore,
  grant: ActorGrant,
  key: string,
): Promise<{ project: RecordProject; source: RecordSource }[]> {
  const projects = await projectsOf(db, grant.principalId);
  if (projects.length === 0) {
    return [];
  }
  const id = sha256(key).slice(0, 32);
  const snaps = await db.getAll(
    ...projects.map((project) =>
      child(db, project.id, RECORD_COLLECTIONS.sources, id),
    ),
  );
  return snaps.flatMap((snap, index) => {
    const source = snap.exists
      ? recordSourceSchema.safeParse(snap.data()).data
      : undefined;
    const project = projects[index];
    return source?.proof && project ? [{ project, source }] : [];
  });
}

function reaches(grant: ActorGrant, projectId: string): boolean {
  return limitedTo(grant)?.includes(projectId) ?? true;
}

async function findUnconfirmed(
  db: Firestore,
  grant: ActorGrant,
  key: string,
): Promise<{ project: RecordProject; source: RecordSource } | null> {
  const first = (await unconfirmedCopies(db, grant, key)).find(({ project }) =>
    reaches(grant, project.id),
  );
  if (!first) {
    return null;
  }
  authorize(grant, first.project, "read");
  return first;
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
    const write = evidenceWriter(tx, db, projectId);
    let changed = 0;
    for (const snap of snaps) {
      if (!snap.exists) {
        continue;
      }
      const event = storedEvent(snap.data());
      if (
        !EVENT_KIND_RULES[event.kind].publishable ||
        event.published === published
      ) {
        continue;
      }
      write.update("events", snap.id, { published });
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
        `${published ? "Published" : "Unpublished"} ${counted(changed, "update")}`,
        `publish:${eventIds.join(",")}:${published}:${now.getTime()}`,
      );
    }
    return changed;
  });
}

/* Leaving: when an account is deleted, its record goes with it. */

export interface RecordDeparture {
  readonly keysRevoked: number;
  readonly projectsLeft: number;
  readonly projectsDeleted: number;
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
 * archived and made private; one nobody else is on is deleted), and what
 * was handed to it or waiting as news for it goes.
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
  // Every source key the account brought, on any project, before anything reads one.
  await deleteHolderSourceSecrets(db, uid);
  // What the account's agents called: a log of its own, not the record's.
  await deleteAgentCalls(db, uid);
  await leaveSharedBoards(db, uid, now);
  const labels = new Set<string>();
  let keysRevoked = await revokeHeldKeys(db, uid, now, labels);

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
      // Every read before forgetBoardGrants writes.
      const briefReads = await tx.get(
        projectRef(db, project.id)
          .collection(RECORD_COLLECTIONS.briefReads)
          .where("holderId", "==", uid),
      );
      const openHandoffs = await readOpenHandoffs(db, tx, project.id);
      const starter = await starterIn(tx, db, project);
      await forgetBoardGrants(tx, db, project.id, [uid]);
      const kept = withoutPerson(project, uid);
      if (!kept) {
        return true;
      }
      for (const read of briefReads.docs) {
        tx.delete(read.ref);
      }
      writeLeavingHandoffs(tx, openHandoffs, [uid], kept.members, now);
      const next = recordProjectSchema.parse({
        ...kept,
        updatedAt: now.toISOString(),
        revision: project.revision + 1,
      });
      tx.set(projectRef(db, project.id), next);
      starter.passOn(next);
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

  // Work handed to the account before 12/12, still stored, goes with it.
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
  // Handoffs they asked for or were handed go; their moves on others' stay
  // without them.
  await forgetHandoffsOf(db, uid);
  // What they finished was theirs alone.
  await forgetDeliveredOf(db, uid);
  // Routes naming them go; rules they turned on go off.
  await forgetHandoffRulesOf(db, uid);
  return {
    keysRevoked,
    projectsLeft,
    projectsDeleted,
    handoffsDeleted: handed.docs.length,
    signalsDeleted: gone.length - handed.docs.length,
  };
}

/* Reading public sources: what GitHub and a project's own site say. */

/** A source's own adapter writing what it read: `sourceStandsBehind` counts it. */
export function sourceAdapterGrant(
  uid: string,
  projectId: string,
  sourceId: string,
  adapter: "github" | "site" | SourceConnector | PublicReader,
): ActorGrant {
  return {
    actor: { kind: "source", sourceId, adapter },
    principalId: uid,
    scopes: AGENT_SCOPE_SETS.sourceReader,
    projectIds: [projectId],
  };
}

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

/** Repositories offered to a person to add with one tap, one document per person. */
const REPO_CANDIDATES = "recordRepoCandidates";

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
  const keyOf = (name: string) => sourceKey("repo", name);
  const held = await holdersOf(db, fullNames.map(keyOf));
  return new Set(fullNames.filter((name) => held.has(keyOf(name))));
}

/**
 * The person who started a project deletes it: its sources (so they can be attached again),
 * events, any open items and handed work stored before 12/12, and what any
 * source showed. A person's act, never a key's; nobody else on it can.
 */
export async function deleteProject(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
): Promise<void> {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "members");
  const starters = await readStarters(db, [project]);
  if (starters.get(projectId) !== grant.principalId) {
    throw new RecordRuleBroken(
      "forbidden",
      "Only the person who started this project deletes it",
    );
  }
  const handed = await db
    .collection(RECORD_COLLECTIONS.inbox)
    .where("projectId", "==", projectId)
    .get();
  for (let i = 0; i < handed.docs.length; i += 400) {
    const batch = db.batch();
    for (const doc of handed.docs.slice(i, i + 400)) {
      batch.delete(doc.ref);
    }
    await batch.commit();
  }
  await deleteProjectTree(db, projectId);
}
