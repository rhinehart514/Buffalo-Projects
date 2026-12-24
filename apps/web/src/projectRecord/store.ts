import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";

import {
  AGENT_SCOPE_SETS,
  EVENT_KIND_RULES,
  HANDOFF_LIMITS,
  handoffSchema,
  agentKeySchema,
  commitDataSchema,
  recordEventSchema,
  recordProjectSchema,
  recordSourceSchema,
  sourceKindSchema,
  type Actor,
  type AgentKey,
  type EventInput,
  type RecordEvent,
  type RecordProject,
  type RecordSource,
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
import { child, projectRef, RECORD_COLLECTIONS } from "./collectionsStore";
import { factLineSchema, trendSchema, type FactLine } from "./contracts";
import {
  applyBriefOp,
  authorize,
  changeMembers,
  storedTrendDay,
  trendWith,
  type TrendDay,
  contentHash,
  foldState,
  planEvent,
  RecordRuleBroken,
  sha256,
  sourceKey,
  sourceStandsBehind,
  storedEventId,
  withoutPerson,
  type ActorGrant,
  type ProjectState,
} from "./core";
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
import { proofCodeFrom, PUBLIC_KINDS, type PublicReader } from "./read/public";
import {
  forgetBoardGrants,
  leaveSharedBoards,
  removeBoardPins,
} from "./sharedBoardsStore";
import { deleteProjectSignals } from "./signalStore";
import {
  deleteHolderSourceSecrets,
  deleteProjectSourceSecrets,
  deleteSourceSecretIn,
  heldSecretsIn,
} from "./sourceSecretStore";

import { counted } from "@/lib/counted";

export { child, projectRef, RECORD_COLLECTIONS };

const STATE_FRESH_MS = 5 * 60_000;
/** Bump when foldState changes meaning, so cached states from before a deploy refold. */
const FOLD_VERSION = 11;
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
    // Pausing or archiving changes what agents may touch: a person's call.
    if (patch.status !== undefined && grant.actor.kind === "agent") {
      throw new RecordRuleBroken(
        "forbidden",
        "Only a person changes a project's status; record a note saying why it should change",
      );
    }
    if (project.revision !== patch.expectedRevision) {
      throw new RecordRuleBroken(
        "conflict",
        "The project changed; read it again",
      );
    }
    // Moving it to the back burner answers the quiet rule's ask (12/17).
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
    const write = await prepareMembers(tx, db, project, members, [
      ...Object.keys(change.add ?? {}),
      ...(change.remove ?? []),
    ]);
    return ownersNotes(
      write(grant.actor, now, "Changed who is on this project"),
    );
  });
}

/**
 * The reads a change of who is on a project needs, in a transaction, and the
 * writes that follow: what someone who left was handed, their keys and
 * board grants go with them, and open handoffs that waited on them are handed
 * on. Every read happens here, before any write. `touched` are the people
 * whose board grants are forgotten.
 */
export async function prepareMembers(
  tx: Transaction,
  db: Firestore,
  project: RecordProject,
  members: RecordProject["members"],
  touched: readonly string[],
): Promise<(actor: Actor, now: Date, title: string) => RecordProject> {
  const projectId = project.id;
  {
    // Work handed to someone who left (stored before 12/12) goes with them.
    const gone = Object.keys(project.members).filter((uid) => !members[uid]);
    const handed = await Promise.all(
      gone.flatMap((uid) => [
        tx.get(
          db
            .collection(RECORD_COLLECTIONS.inbox)
            .where("projectId", "==", projectId)
            .where("holderId", "==", uid),
        ),
        // Which of their agents read the brief, kept before 12/12, goes too.
        tx.get(
          projectRef(db, projectId)
            .collection(RECORD_COLLECTIONS.briefReads)
            .where("holderId", "==", uid),
        ),
      ]),
    );
    // Open handoffs that waited on someone who left are handed on.
    const openHandoffs = gone.length
      ? await readOpenHandoffs(db, tx, projectId)
      : [];
    // Keys someone brought leave the project with them.
    const keys = await heldSecretsIn(tx, db, projectId, gone);
    // forgetBoardGrants reads, then writes: it runs after every other read.
    if (touched.length) {
      await forgetBoardGrants(tx, db, projectId, [...touched]);
    }
    return (actor, now, title) => {
      for (const doc of handed.flatMap((snap) => snap.docs)) {
        tx.delete(doc.ref);
      }
      writeLeavingHandoffs(tx, openHandoffs, gone, members, now);
      for (const ref of keys) {
        tx.delete(ref);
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
        actor,
        now,
        "project",
        title,
        `rev${next.revision}`,
      );
      return next;
    };
  }
}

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
    loopId: null,
    expiresAt: null,
    published: false,
  };
  tx.set(child(db, projectId, RECORD_COLLECTIONS.events, id), event);
}

/**
 * Whether attaching this source asks for proof first: an outside service's
 * page (a channel, package, store, events page or campaign) at an address.
 * Pasting one proves nothing about who runs it, so it holds its address only
 * once its own page shows the code (`confirmSource`).
 */
export function needsProof(kind: SourceKind, ref: string): boolean {
  return PUBLIC_KINDS.includes(kind) && /^https?:\/\//u.test(ref.trim());
}

const GITHUB_REPO_KEY = "repo:github.com/";

/** The GitHub account a repository sits under, from its key; null for anything that isn't one. */
export function githubOwnerOf(key: string): string | null {
  return key.startsWith(GITHUB_REPO_KEY)
    ? (key.slice(GITHUB_REPO_KEY.length).split("/")[0] ?? null)
    : null;
}

/**
 * Whether this person signed in with the GitHub account a repository sits
 * under: the one way a repository is theirs without a code. The login is the
 * one GitHub gave at sign-in (`users/{uid}.githubLogin`), never a profile
 * field a person types.
 */
async function signedInAsOwner(
  db: Firestore,
  uid: string,
  owner: string,
): Promise<boolean> {
  return (await githubLoginOf(db, uid)) === owner;
}

/**
 * The GitHub account a person signed in with, lowercased, or null when they
 * never signed in with GitHub.
 */
export async function githubLoginOf(
  db: Firestore,
  uid: string,
): Promise<string | null> {
  const login = z
    .string()
    .min(1)
    .safeParse(
      (await db.collection("users").doc(uid).get()).get("githubLogin"),
    );
  return login.success ? login.data.toLowerCase() : null;
}

/**
 * A repository GitHub shows only through our GitHub App is private, so what
 * it says counts for the project's own people, as Stripe's does, and never
 * on a public page or in a team's table.
 */
export async function keepSourcePrivate(
  db: Firestore,
  projectId: string,
  sourceId: string,
): Promise<void> {
  await child(db, projectId, RECORD_COLLECTIONS.sources, sourceId).set(
    { countsPublicly: false },
    { merge: true },
  );
}

/**
 * Whether a source of this kind can sit on a project holding no address: an
 * outside service's page, or a GitHub repository (12/18). Naming a public
 * repository proves nothing about whose it is either, so it holds its address
 * only for the account it sits under or once its description shows the code.
 * Unlike a page, it is read while it waits (`unread` in core.ts).
 */
function mayWait(kind: SourceKind, ref: string): boolean {
  return (
    needsProof(kind, ref) ||
    (kind === "repo" && githubOwnerOf(sourceKey(kind, ref)) !== null)
  );
}

/**
 * Where a repository that holds no address yet says which project reads it,
 * so the nightly read still finds that project (`listReadableProjectIds`
 * lists by this collection). One per project and repository, beside the one
 * document per address that says who holds it; gone once the repository is
 * confirmed, taken off or detached, or its project is deleted.
 */
function waitingRepoRef(db: Firestore, key: string, projectId: string) {
  return db
    .collection(RECORD_COLLECTIONS.sourceKeys)
    .doc(sha256(`${key}\n${projectId}`));
}

/** Whether attaching this source, by this person, waits on proof. */
async function waitsOnProof(
  db: Firestore,
  grant: ActorGrant,
  kind: SourceKind,
  ref: string,
): Promise<boolean> {
  if (needsProof(kind, ref)) {
    return true;
  }
  const owner = kind === "repo" ? githubOwnerOf(sourceKey(kind, ref)) : null;
  return (
    owner !== null && !(await signedInAsOwner(db, grant.principalId, owner))
  );
}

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
      tx.create(keyRef, { key, projectId, sourceId: source.id });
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
    tx.set(sourceRef, source);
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
    const claimed = await tx.get(keyRef);
    if (claimed.exists && claimed.get("projectId") !== projectId) {
      tx.delete(ref);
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
    tx.set(ref, confirmed);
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
 * Which of these unconfirmed sources another project has since confirmed:
 * they hold nothing here any more, and their project says so.
 */
export async function takenElsewhere(
  db: Firestore,
  sources: readonly RecordSource[],
): Promise<Set<string>> {
  const waiting = sources.filter((source) => source.proof);
  if (waiting.length === 0) {
    return new Set();
  }
  const snaps = await db.getAll(
    ...waiting.map((source) =>
      db.collection(RECORD_COLLECTIONS.sourceKeys).doc(sha256(source.key)),
    ),
  );
  return new Set(
    waiting
      .filter((source, index) => {
        const snap = snaps[index];
        return snap?.exists && snap.get("projectId") !== source.projectId;
      })
      .map((source) => source.id),
  );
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
    const keyRef = db
      .collection(RECORD_COLLECTIONS.sourceKeys)
      .doc(sha256(source.key));
    // An unconfirmed source holds no address: another project's stays.
    const claimed = await tx.get(keyRef);
    if (claimed.exists && claimed.get("projectId") === projectId) {
      tx.delete(keyRef);
    }
    tx.delete(waitingRepoRef(db, source.key, projectId));
    tx.delete(ref);
    // A key brought for this source is withdrawn with it.
    deleteSourceSecretIn(tx, db, sourceId);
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
    // Only what a source's own reader writes closes a handoff (12/17).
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
    // A rule turned on by the team's owner opens an ask from a failing site check (12/17).
    const siteDown = await prepareSiteDown(
      db,
      tx,
      project,
      actor,
      events,
      sources,
      now,
    );

    for (const event of events) {
      tx.create(
        child(db, projectId, RECORD_COLLECTIONS.events, event.id),
        recordEventSchema.parse(event),
      );
      if (event.supersedeKey) {
        const ref = child(
          db,
          projectId,
          RECORD_COLLECTIONS.latest,
          sha256(event.supersedeKey).slice(0, 40),
        );
        if ((latestAt.get(ref.id) ?? "") < event.at) {
          tx.set(ref, event);
          latestAt.set(ref.id, event.at);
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
 * Adds which AI agents helped to commits a repository's own reader recorded
 * before the record kept that (12/14). Only a commit this same source wrote,
 * with no data yet and everything else it said unchanged, gains the agents
 * its message names; anything else is left as it is. Running it again
 * changes nothing. Returns how many commits it changed.
 */
export async function addCommitAgents(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  inputs: readonly EventInput[],
): Promise<number> {
  const commits = inputs.filter(
    (input) =>
      input.kind === "commit" && commitDataSchema.safeParse(input.data).success,
  );
  if (grant.actor.kind !== "source" || commits.length === 0) {
    return 0;
  }
  return db.runTransaction(async (tx) => {
    const project = await loadProject(db, projectId, tx);
    authorize(grant, project, "record");
    const refs = commits.map((input) =>
      child(
        db,
        projectId,
        RECORD_COLLECTIONS.events,
        storedEventId(projectId, grant.actor, input.clientId),
      ),
    );
    const snaps = await tx.getAll(...refs);
    let changed = 0;
    snaps.forEach((snap, index) => {
      const input = commits[index]!;
      const { data: _agents, ...without } = input;
      if (
        snap.exists &&
        snap.get("kind") === "commit" &&
        snap.get("data") === null &&
        snap.get("contentHash") === contentHash(without)
      ) {
        tx.update(snap.ref, {
          data: commitDataSchema.parse(input.data),
          contentHash: contentHash(input),
        });
        changed += 1;
      }
    });
    return changed;
  });
}

/**
 * Which of these events this actor already recorded, by clientId, with the
 * data each carries: how a dry run says what a write would add, writing nothing.
 */
export async function readRecordedByClientId(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  clientIds: readonly string[],
): Promise<Map<string, { readonly data: unknown }>> {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "read");
  const found = new Map<string, { readonly data: unknown }>();
  for (let i = 0; i < clientIds.length; i += 200) {
    const chunk = clientIds.slice(i, i + 200);
    const snaps = await db.getAll(
      ...chunk.map((clientId) =>
        child(
          db,
          projectId,
          RECORD_COLLECTIONS.events,
          storedEventId(projectId, grant.actor, clientId),
        ),
      ),
    );
    snaps.forEach((snap, index) => {
      if (snap.exists) {
        found.set(chunk[index]!, { data: snap.get("data") ?? null });
      }
    });
  }
  return found;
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

/**
 * A project as readers see it: the brief's kept lines only. Stored proposed
 * lines and boundaries stay in storage for the release before 12/12.
 */
function ownersNotes(project: RecordProject): RecordProject {
  return {
    ...project,
    brief: {
      version: project.brief.version,
      lines: project.brief.lines.filter((line) => line.state === "kept"),
      boundaries: {},
    },
  };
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

async function readParts(db: Firestore, project: RecordProject, now: Date) {
  const base = projectRef(db, project.id);
  const [sources, recent, latest] = await Promise.all([
    base.collection(RECORD_COLLECTIONS.sources).get(),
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
    now,
  });
  return { sources: parsedSources, recent: recentEvents, state };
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
  const trend = await rememberDay(db, projectId, parts.state, now);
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
  return { project: ownersNotes(project), ...parts, seen, trend };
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
    "id" | "name" | "line" | "status" | "visibility" | "revision" | "memberIds"
  >;
  readonly state: ProjectState;
  /** Recorded days, oldest first; a quiet day has none. */
  readonly trend: readonly TrendDay[];
}

/** Every project an actor can reach, each with its cached state (at most 30 s old). */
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
      // (every write appends an event), and for a few minutes at most, since
      // agents' cursors lapse and projects go quiet with time.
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
    scopes: AGENT_SCOPE_SETS.system,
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
    return mayWait(kind, ref) ? findUnconfirmed(db, grant, key) : null;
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

/** This person's own projects waiting on proof for this address. */
async function unconfirmedCopies(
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

async function findUnconfirmed(
  db: Firestore,
  grant: ActorGrant,
  key: string,
): Promise<{ project: RecordProject; source: RecordSource } | null> {
  const [first] = await unconfirmedCopies(db, grant, key);
  if (!first) {
    return null;
  }
  authorize(grant, first.project, "read");
  return first;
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
        `${published ? "Published" : "Unpublished"} ${counted(changed, "update")}`,
        `publish:${eventIds.join(",")}:${published}:${now.getTime()}`,
      );
    }
    return changed;
  });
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
      await ref.set({ days: days.map(storedTrendDay) });
    }
    return days;
  } catch {
    return [];
  }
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

/** A project nobody else is on: its source claims first, then the whole tree. */
async function deleteProjectTree(db: Firestore, projectId: string) {
  await removeBoardPins(db, projectId);
  const base = projectRef(db, projectId);
  const sources = await base.collection(RECORD_COLLECTIONS.sources).get();
  const keyRefs = sources.docs.flatMap((d) => {
    const source = recordSourceSchema.safeParse(d.data()).data;
    return source
      ? [
          db.collection(RECORD_COLLECTIONS.sourceKeys).doc(sha256(source.key)),
          // A repository still waiting holds no address, only this note.
          waitingRepoRef(db, source.key, projectId),
        ]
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
  for (const [name, field] of [
    [RECORD_COLLECTIONS.joins, "projectId"],
    [RECORD_COLLECTIONS.shareLinks, "projectId"],
    [RECORD_COLLECTIONS.cards, "projectId"],
    [RECORD_COLLECTIONS.teamLinks, "projectId"],
    [RECORD_COLLECTIONS.handoffs, "projectId"],
    // A fork's link to where it came from, both ways: nowhere to go once gone.
    [RECORD_COLLECTIONS.lineage, "childId"],
    [RECORD_COLLECTIONS.lineage, "parentId"],
  ] as const) {
    const held = await db.collection(name).where(field, "==", projectId).get();
    for (const doc of held.docs) {
      await doc.ref.delete();
    }
  }
  await deleteProjectSignals(db, projectId);
  await deleteProjectSourceSecrets(db, projectId);
  await db.recursiveDelete(base);
}

/* Reading public sources: what GitHub and a project's own site say. */

/** A source's own adapter writing what it read: `sourceStandsBehind` counts it. */
export function sourceAdapterGrant(
  uid: string,
  projectId: string,
  sourceId: string,
  adapter: "github" | "site" | "stripe" | "plausible" | PublicReader,
): ActorGrant {
  return {
    actor: { kind: "source", sourceId, adapter },
    principalId: uid,
    scopes: AGENT_SCOPE_SETS.sourceReader,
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

/** The most events one sourced read returns: twelve busy weeks fit. */
const SOURCED_EVENTS_MAX = 5_000;

/**
 * Events of these kinds that happened since `since` and that a source the
 * project holds itself stands behind (`sourceStandsBehind`), oldest first.
 * What a person or agent typed never comes back.
 */
export async function readSourcedEvents(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  since: Date,
  kinds: ReadonlySet<RecordEvent["kind"]>,
): Promise<RecordEvent[]> {
  const { sources } = await readProjectSources(db, grant, projectId);
  const byId = new Map(sources.map((source) => [source.id, source]));
  const snap = await projectRef(db, projectId)
    .collection(RECORD_COLLECTIONS.events)
    .where("at", ">=", since.toISOString())
    .orderBy("at", "asc")
    .limit(SOURCED_EVENTS_MAX)
    .get();
  return snap.docs.flatMap((d) => {
    const event = recordEventSchema.safeParse(d.data()).data;
    return event &&
      kinds.has(event.kind) &&
      event.sourceId !== null &&
      sourceStandsBehind(event, byId.get(event.sourceId) ?? null) !== null
      ? [event]
      : [];
  });
}

/** Facts a source showed that are words, not numbers or events: language, license, a price. */
const SOURCE_FACTS = "recordFacts";
/** Repositories offered to a person to add with one tap, one document per person. */
const REPO_CANDIDATES = "recordRepoCandidates";
/** Where the nightly read of every source left off. */
const READ_CURSORS = "recordReadCursors";

const sourceFactsSchema = z.object({
  sourceId: z.string(),
  kind: sourceKindSchema,
  readAt: z.string(),
  lines: z.array(factLineSchema).max(40),
  picture: z
    .object({ url: z.string().max(2048), source: z.string().max(2048) })
    .nullable(),
  /** The last numbers recorded as measures, so a night only writes a change. */
  values: z.record(z.string(), z.number()).default({}),
});
export type { FactLine };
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
    if (
      key.startsWith("repo:github.com/") ||
      key.startsWith("site:") ||
      PUBLIC_KINDS.some((kind) => key.startsWith(`${kind}:`))
    ) {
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
 * events, any open items and handed work stored before 12/12, and what any
 * source showed. A person's act, never a key's; viewers can't.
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
