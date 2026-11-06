import "server-only";

import {
  focusReportSchema,
  PRESENCE_TTL_MS,
  presenceSessionSchema,
  projectModelSchema,
  type FocusReport,
  type ModelChange,
  type PresenceSession,
  type PresenceView,
  type ProjectModel,
} from "@buffalo/schema";
import type { ProjectReference } from "@buffalo/schema";
import type {
  DocumentData,
  Firestore,
  Transaction,
} from "firebase-admin/firestore";
import { z } from "zod";

import {
  applyModelChanges,
  emptyModel,
  ModelRuleBroken,
  presenceView,
  type ModelAccess,
} from "./core";

import {
  BuildConflict,
  BuildForbidden,
  BuildInvalid,
} from "@/lib/operationErrors";
import { projectModelEnabledFor } from "@/projects/agentAccess";
import { requireProjectAccess } from "@/projects/authority";
import type { ProjectAuthority } from "@/projects/relationships";
import { projectDocument } from "@/projects/repository";
import { adminDb } from "@/services/firebaseAdmin";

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
  };
}

/** Grants and account state are read inside the transaction that uses them. */
export async function requireProjectContext(
  transaction: Transaction,
  reference: ProjectReference,
  actorId: string,
  database: Firestore = adminDb,
): Promise<ProjectContext> {
  await requireProjectModelEnabled(actorId, database);
  const authority = await requireProjectAccess(
    transaction,
    reference,
    actorId,
    "read",
    database,
  );
  return contextFrom(reference, authority, actorId);
}

export function parseProjectModel(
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
    return { context, model: parseProjectModel(reference, document.data()) };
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
    const current = parseProjectModel(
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
      next = applyModelChanges(current, changes, actorId, context.access, now);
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

export type ModelTaskTransition = "tasked" | "done" | "open";
export async function transitionModelTaskInTransaction(
  transaction: Transaction,
  reference: ProjectReference,
  task: { moveId: string; updatedAt: string },
  transition: ModelTaskTransition,
  database: Firestore = adminDb,
): Promise<ProjectModel> {
  const target = modelDocument(reference, database);
  const current = parseProjectModel(
    reference,
    (await transaction.get(target)).data(),
  );
  const next = projectModelSchema.parse({
    ...current,
    revision: current.revision + 1,
    moves: current.moves.map((move) => {
      if (move.id !== task.moveId) {
        return move;
      }
      if (transition === "done") {
        return { ...move, status: "done", closedAt: task.updatedAt };
      }
      if (transition === "open") {
        return move.status === "tasked" ? { ...move, status: "open" } : move;
      }
      return move.status === "open" ? { ...move, status: "tasked" } : move;
    }),
  });
  transaction.set(target, next);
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
      transaction.get(collection.orderBy("reportedAt", "desc").limit(100)),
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
  await sweepExpiredPresence(reference, database, now);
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
      presenceCollection(reference, database)
        .orderBy("reportedAt", "desc")
        .limit(100),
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
  database: Firestore,
  now: Date,
): Promise<void> {
  const cutoff = new Date(now.getTime() - PRESENCE_TTL_MS).toISOString();
  await database.runTransaction(async (transaction) => {
    const expired = await transaction.get(
      presenceCollection(reference, database)
        .orderBy("reportedAt", "asc")
        .limit(100),
    );
    for (const document of expired.docs) {
      const session = parsePresence(document.data());
      if (session && Date.parse(session.reportedAt) < Date.parse(cutoff)) {
        transaction.delete(document.ref);
      }
    }
  });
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

export async function readProjectStateInTransaction(
  transaction: Transaction,
  reference: ProjectReference,
  database: Firestore = adminDb,
  now: Date = new Date(),
) {
  const [model, presence] = await Promise.all([
    transaction.get(modelDocument(reference, database)),
    transaction.get(
      presenceCollection(reference, database)
        .orderBy("reportedAt", "desc")
        .limit(100),
    ),
  ]);
  const sessions = presence.docs.flatMap((doc) => {
    const parsed = parsePresence(doc.data());
    return parsed ? [parsed] : [];
  });
  return {
    model: parseProjectModel(reference, model.data()),
    presence: presenceView(sessions, now),
  };
}
