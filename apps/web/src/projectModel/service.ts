import "server-only";

import type {
  DocumentData,
  Firestore,
  Transaction,
} from "firebase-admin/firestore";
import { z } from "zod";

import {
  focusReportSchema,
  presenceSessionSchema,
  projectModelSchema,
  type FocusReport,
  type ModelChange,
  type PresenceSession,
  type PresenceView,
  type ProjectModel,
} from "./contracts";
import {
  applyModelChanges,
  emptyModel,
  ModelRuleBroken,
  presenceView,
  type ModelAccess,
} from "./core";

import type { ProjectReference } from "@/building/contracts";
import {
  BuildConflict,
  BuildForbidden,
  BuildInvalid,
  requireProjectAccess,
  type ProjectAuthority,
} from "@/building/store";
import { projectDocument } from "@/projects/repository";
import { adminDb } from "@/services/firebaseAdmin";

const githubUsernameSchema = z.object({
  githubUsername: z.string().trim().min(1).max(100),
});

/**
 * v1 is limited to an allowlist in PROJECT_MODEL_BUILDER_IDS. Entries are
 * builder uids or "github:<login>", matched against the GitHub account the
 * builder connected. Unset means nobody.
 *
 * Returns the subset of `builderIds` on the allowlist, reading builder
 * documents only when a github entry needs matching.
 */
export async function projectModelEnabledBuilders(
  builderIds: readonly string[],
  database: Firestore = adminDb,
): Promise<ReadonlySet<string>> {
  const entries = (process.env["PROJECT_MODEL_BUILDER_IDS"] ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  const unique = [...new Set(builderIds)];
  const enabled = new Set(unique.filter((id) => entries.includes(id)));
  const logins = entries
    .filter((entry) => entry.toLowerCase().startsWith("github:"))
    .map((entry) => entry.slice("github:".length).toLowerCase());
  const unresolved = unique.filter((id) => !enabled.has(id));
  if (logins.length === 0 || unresolved.length === 0) {
    return enabled;
  }
  const builders = await database.getAll(
    ...unresolved.map((id) => database.collection("builders").doc(id)),
  );
  for (const builder of builders) {
    const parsed = githubUsernameSchema.safeParse(builder.data());
    if (
      parsed.success &&
      logins.includes(parsed.data.githubUsername.toLowerCase())
    ) {
      enabled.add(builder.id);
    }
  }
  return enabled;
}

/** Whether this one account is on the allowlist (agent connections). */
export async function projectModelEnabledFor(
  builderId: string,
  database: Firestore = adminDb,
): Promise<boolean> {
  return (await projectModelEnabledBuilders([builderId], database)).has(
    builderId,
  );
}

/**
 * A Project is enrolled when any owner or co-owner is on the allowlist.
 * Every member of an enrolled Project can then read its model and make the
 * changes their role allows, whether or not they are on the list themselves.
 */
export async function projectModelEnabledForProject(
  ownerIds: readonly string[],
  database: Firestore = adminDb,
): Promise<boolean> {
  return (await projectModelEnabledBuilders(ownerIds, database)).size > 0;
}

export async function requireProjectModelEnabled(
  builderId: string,
  database: Firestore = adminDb,
): Promise<void> {
  if (!(await projectModelEnabledFor(builderId, database))) {
    throw new BuildForbidden("Project model is not enabled for this account");
  }
}

export function modelDocument(
  reference: ProjectReference,
  database: Firestore = adminDb,
) {
  return projectDocument(reference.ownerId, reference.projectId, database)
    .collection("projectModel")
    .doc("current");
}

function presenceCollection(
  reference: ProjectReference,
  database: Firestore = adminDb,
) {
  return projectDocument(
    reference.ownerId,
    reference.projectId,
    database,
  ).collection("agentPresence");
}

export interface ProjectContext {
  readonly reference: ProjectReference;
  readonly title: string;
  readonly access: ModelAccess;
  readonly ownerIds: readonly string[];
  /** Owners, co-owners and collaborators. */
  readonly memberIds: readonly string[];
}

function contextFrom(
  reference: ProjectReference,
  authority: ProjectAuthority,
  actorId: string,
): ProjectContext {
  const ownerIds = [reference.ownerId, ...(authority.coOwnerIds ?? [])];
  return {
    reference,
    title: authority.title,
    access: ownerIds.includes(actorId) ? "edit" : "read",
    ownerIds,
    memberIds: [
      ...new Set([...ownerIds, ...(authority.collaboratorIds ?? [])]),
    ],
  };
}

/**
 * Grants and account state are read inside the transaction that uses them.
 * Membership comes first, so a non-member learns nothing about enrollment.
 */
export async function requireProjectContext(
  transaction: Transaction,
  reference: ProjectReference,
  actorId: string,
  database: Firestore = adminDb,
): Promise<ProjectContext> {
  const authority = await requireProjectAccess(
    transaction,
    reference,
    actorId,
    "read",
    database,
  );
  const context = contextFrom(reference, authority, actorId);
  if (!(await projectModelEnabledForProject(context.ownerIds, database))) {
    throw new BuildForbidden("Project model is not enabled for this Project");
  }
  return context;
}

function parseModel(
  reference: ProjectReference,
  data: DocumentData | undefined,
): ProjectModel {
  if (!data) {
    return emptyModel(reference.ownerId, reference.projectId);
  }
  const parsed = projectModelSchema.safeParse(data);
  if (
    !parsed.success ||
    parsed.data.ownerId !== reference.ownerId ||
    parsed.data.projectId !== reference.projectId
  ) {
    throw new BuildInvalid("Stored Project model is unreadable");
  }
  return parsed.data;
}

export interface ModelRead {
  readonly context: ProjectContext;
  readonly model: ProjectModel;
}

export async function readProjectModel(
  actorId: string,
  reference: ProjectReference,
  database: Firestore = adminDb,
): Promise<ModelRead> {
  return database.runTransaction(async (transaction) => {
    const context = await requireProjectContext(
      transaction,
      reference,
      actorId,
      database,
    );
    const document = await transaction.get(modelDocument(reference, database));
    return { context, model: parseModel(reference, document.data()) };
  });
}

export async function changeProjectModel(
  actorId: string,
  reference: ProjectReference,
  expectedRevision: number,
  changes: readonly ModelChange[],
  database: Firestore = adminDb,
  now: Date = new Date(),
): Promise<ModelRead> {
  return database.runTransaction(async (transaction) => {
    const context = await requireProjectContext(
      transaction,
      reference,
      actorId,
      database,
    );
    const target = modelDocument(reference, database);
    const current = parseModel(
      reference,
      (await transaction.get(target)).data(),
    );
    if (current.revision !== expectedRevision) {
      throw new BuildConflict(
        "This Project model changed. Reload before editing.",
      );
    }
    let next: ProjectModel;
    try {
      next = applyModelChanges(current, changes, actorId, context.access, now, {
        memberIds: context.memberIds,
      });
    } catch (error) {
      if (error instanceof ModelRuleBroken) {
        throw new BuildInvalid(error.message);
      }
      throw error;
    }
    transaction.set(target, projectModelSchema.parse(next));
    return { context, model: next };
  });
}

/** Writes a model inside an existing transaction; used by agent delegation. */
export async function updateModelInTransaction(
  transaction: Transaction,
  reference: ProjectReference,
  update: (model: ProjectModel) => ProjectModel,
  database: Firestore = adminDb,
): Promise<ProjectModel> {
  const target = modelDocument(reference, database);
  const current = parseModel(reference, (await transaction.get(target)).data());
  const next = { ...update(current), revision: current.revision + 1 };
  transaction.set(target, projectModelSchema.parse(next));
  return next;
}

function parsePresence(data: DocumentData): PresenceSession | null {
  const parsed = presenceSessionSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

export async function reportFocus(
  actorId: string,
  reference: ProjectReference,
  focus: z.input<typeof focusReportSchema>,
  database: Firestore = adminDb,
  now: Date = new Date(),
): Promise<PresenceView> {
  const report: FocusReport = focusReportSchema.parse(focus);
  const collection = presenceCollection(reference, database);
  const sessions = await database.runTransaction(async (transaction) => {
    await requireProjectContext(transaction, reference, actorId, database);
    const target = collection.doc(report.sessionId);
    const [existing, all] = await Promise.all([
      transaction.get(target),
      transaction.get(collection.limit(100)),
    ]);
    const previous = existing.exists
      ? parsePresence(existing.data() ?? {})
      : null;
    if (previous && previous.builderId !== actorId) {
      throw new BuildForbidden("That session belongs to someone else");
    }
    const at = now.toISOString();
    const session: PresenceSession = {
      sessionId: report.sessionId,
      builderId: actorId,
      agent: report.agent,
      summary: report.summary,
      paths: report.paths,
      partId: report.partId ?? null,
      goalIds: report.goalIds,
      startedAt: previous?.startedAt ?? at,
      reportedAt: at,
    };
    transaction.set(target, session);
    const others = all.docs
      .filter((document) => document.id !== report.sessionId)
      .flatMap((document) => {
        const parsed = parsePresence(document.data());
        return parsed ? [parsed] : [];
      });
    return [session, ...others];
  });
  await sweepExpiredPresence(reference, sessions, database, now);
  return presenceView(sessions, now);
}

export async function readPresence(
  actorId: string,
  reference: ProjectReference,
  database: Firestore = adminDb,
  now: Date = new Date(),
): Promise<PresenceView> {
  const sessions = await database.runTransaction(async (transaction) => {
    await requireProjectContext(transaction, reference, actorId, database);
    const all = await transaction.get(
      presenceCollection(reference, database).limit(100),
    );
    return all.docs.flatMap((document) => {
      const parsed = parsePresence(document.data());
      return parsed ? [parsed] : [];
    });
  });
  return presenceView(sessions, now);
}

export async function endFocus(
  actorId: string,
  reference: ProjectReference,
  sessionId: string,
  database: Firestore = adminDb,
): Promise<void> {
  await database.runTransaction(async (transaction) => {
    await requireProjectContext(transaction, reference, actorId, database);
    const target = presenceCollection(reference, database).doc(sessionId);
    const existing = await transaction.get(target);
    const parsed = existing.exists
      ? parsePresence(existing.data() ?? {})
      : null;
    if (parsed && parsed.builderId === actorId) {
      transaction.delete(target);
    }
  });
}

async function sweepExpiredPresence(
  reference: ProjectReference,
  sessions: readonly PresenceSession[],
  database: Firestore,
  now: Date,
): Promise<void> {
  const live = new Set(
    presenceView(sessions, now).sessions.map((s) => s.sessionId),
  );
  const expired = sessions.filter((session) => !live.has(session.sessionId));
  if (expired.length === 0) {
    return;
  }
  const batch = database.batch();
  for (const session of expired) {
    batch.delete(
      presenceCollection(reference, database).doc(session.sessionId),
    );
  }
  await batch.commit();
}

const builderNameSchema = z.object({ name: z.string().trim().min(1).max(120) });

export async function builderNames(
  ids: readonly string[],
  database: Firestore = adminDb,
): Promise<Map<string, string>> {
  const unique = [...new Set(ids)].slice(0, 30);
  if (unique.length === 0) {
    return new Map();
  }
  const documents = await database.getAll(
    ...unique.map((id) => database.collection("builders").doc(id)),
  );
  return new Map(
    documents.flatMap((document) => {
      const parsed = builderNameSchema.safeParse(document.data());
      return parsed.success
        ? [
            [
              document.id,
              parsed.data.name.split(" ")[0] ?? parsed.data.name,
            ] as const,
          ]
        : [];
    }),
  );
}
