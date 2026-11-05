import "server-only";

import { randomUUID } from "node:crypto";

import type { DocumentData, Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import {
  agentConnectionRecordSchema,
  agentTaskSchema,
  connectAgentRequestSchema,
  runnerCredentialSchema,
  type AgentConnectionRecord,
  type AgentConnectionSummary,
  type AgentTask,
  type AgentTaskStatus,
  type DecideAgentTask,
  type RequestAgentTask,
  type RunnerCredential,
  type RunnerKind,
} from "./contracts";
import {
  buildTaskPrompt,
  DelegationRuleBroken,
  nextStatus,
  taskIsOpen,
} from "./core";
import { defaultRunners, RunnerFailed, type AgentRunner } from "./runners";

import type { ProjectReference } from "@/building/contracts";
import { BuildConflict, BuildForbidden, BuildInvalid } from "@/lib/operationErrors";
import { decryptField, encryptField } from "@/lib/tokenEncryption";
import {
  projectModelSchema,
  type ProjectModel,
} from "@/projectModel/contracts";
import { emptyModel, markMoveTasked } from "@/projectModel/core";
import {
  builderNames,
  modelDocument,
  requireProjectContext,
  requireProjectModelEnabled,
  updateModelInTransaction,
} from "@/projectModel/service";
import { projectDocument } from "@/projects/repository";
import { adminDb } from "@/services/firebaseAdmin";

/** Records an agent's returned work as a private review draft authored by the connection owner. */
export interface ReviewDraftWriter {
  write(
    builderId: string,
    draft: {
      readonly projectId: string;
      readonly title: string;
      readonly artifactUrl: string;
      readonly summary: string | null;
      readonly sourceRef: string;
    },
  ): Promise<string>;
}

export interface DelegationDependencies {
  readonly database: Firestore;
  readonly runners: ReadonlyMap<RunnerKind, AgentRunner>;
  readonly drafts: ReviewDraftWriter;
  readonly now: () => Date;
}

const projectTitleSchema = z.object({ title: z.string().min(1) });

function connections(database: Firestore, builderId: string) {
  return database
    .collection("builders")
    .doc(builderId)
    .collection("agentConnections");
}

function tasks(database: Firestore, reference: ProjectReference) {
  return projectDocument(
    reference.ownerId,
    reference.projectId,
    database,
  ).collection("agentTasks");
}

function summarize(record: AgentConnectionRecord): AgentConnectionSummary {
  return {
    id: record.id,
    builderId: record.builderId,
    runner: record.runner,
    label: record.label,
    repos: record.repos,
    createdAt: record.createdAt,
  };
}

function parseConnection(
  data: DocumentData | undefined,
): AgentConnectionRecord | null {
  const parsed = agentConnectionRecordSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

function parseTask(data: DocumentData | undefined): AgentTask | null {
  const parsed = agentTaskSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

function readModel(
  reference: ProjectReference,
  data: DocumentData | undefined,
): ProjectModel {
  if (!data) {
    return emptyModel(reference.ownerId, reference.projectId);
  }
  const parsed = projectModelSchema.safeParse(data);
  if (!parsed.success) {
    throw new BuildInvalid("Stored Project model is unreadable");
  }
  return parsed.data;
}

function rule<T>(operation: () => T): T {
  try {
    return operation();
  } catch (error) {
    if (error instanceof DelegationRuleBroken) {
      throw new BuildInvalid(error.message);
    }
    throw error;
  }
}

export function createDelegationService(dependencies: DelegationDependencies) {
  const { database, runners, drafts } = dependencies;

  function decrypt(record: AgentConnectionRecord): RunnerCredential {
    return runnerCredentialSchema.parse(
      JSON.parse(decryptField(record.encryptedCredential, record.builderId)),
    );
  }

  // ── Agent connections ────────────────────────────────────────────────

  async function connectAgent(
    actorId: string,
    input: z.input<typeof connectAgentRequestSchema>,
  ): Promise<AgentConnectionSummary> {
    await requireProjectModelEnabled(actorId, database);
    const request = connectAgentRequestSchema.parse(input);
    if (
      request.credential.runner === "fake" &&
      process.env["NODE_ENV"] === "production"
    ) {
      throw new BuildInvalid("The fake runner is for tests only");
    }
    const id = `conn_${randomUUID().replaceAll("-", "")}`;
    const record: AgentConnectionRecord = {
      id,
      builderId: actorId,
      runner: request.credential.runner,
      label: request.label,
      repos: request.repos,
      encryptedCredential: encryptField(
        JSON.stringify(request.credential),
        actorId,
      ),
      createdAt: dependencies.now().toISOString(),
      revokedAt: null,
    };
    await connections(database, actorId).doc(id).set(record);
    return summarize(record);
  }

  async function revokeAgent(
    actorId: string,
    connectionId: string,
  ): Promise<void> {
    await requireProjectModelEnabled(actorId, database);
    const target = connections(database, actorId).doc(connectionId);
    await database.runTransaction(async (transaction) => {
      const record = parseConnection((await transaction.get(target)).data());
      if (!record || record.builderId !== actorId) {
        throw new BuildForbidden("Connection is unavailable");
      }
      transaction.set(target, {
        ...record,
        revokedAt: dependencies.now().toISOString(),
        encryptedCredential: encryptField('{"runner":"fake"}', actorId),
      });
    });
  }

  async function listAgentConnections(
    actorId: string,
  ): Promise<AgentConnectionSummary[]> {
    await requireProjectModelEnabled(actorId, database);
    const snapshot = await connections(database, actorId).limit(50).get();
    return snapshot.docs.flatMap((document) => {
      const record = parseConnection(document.data());
      return record && !record.revokedAt ? [summarize(record)] : [];
    });
  }

  /** Every active connection held by this Project's owners. Labels only. */
  async function listProjectConnections(
    actorId: string,
    reference: ProjectReference,
  ): Promise<AgentConnectionSummary[]> {
    const context = await database.runTransaction((transaction) =>
      requireProjectContext(transaction, reference, actorId, database),
    );
    const lists = await Promise.all(
      context.ownerIds.map((ownerId) =>
        connections(database, ownerId).limit(50).get(),
      ),
    );
    return lists.flatMap((snapshot) =>
      snapshot.docs.flatMap((document) => {
        const record = parseConnection(document.data());
        return record && !record.revokedAt ? [summarize(record)] : [];
      }),
    );
  }

  // ── Agent tasks ──────────────────────────────────────────────────────

  async function requestAgentTask(
    actorId: string,
    request: RequestAgentTask,
  ): Promise<AgentTask> {
    const now = dependencies.now().toISOString();
    const id = `task_${randomUUID().replaceAll("-", "")}`;
    const task = await database.runTransaction(async (transaction) => {
      const context = await requireProjectContext(
        transaction,
        request.project,
        actorId,
        database,
      );
      if (!context.ownerIds.includes(request.connectionOwnerId)) {
        throw new BuildInvalid(
          "Only a Project owner's agent can take its moves",
        );
      }
      const [modelSnapshot, connectionSnapshot] = await Promise.all([
        transaction.get(modelDocument(request.project, database)),
        transaction.get(
          connections(database, request.connectionOwnerId).doc(
            request.connectionId,
          ),
        ),
      ]);
      const connection = parseConnection(connectionSnapshot.data());
      if (!connection || connection.revokedAt) {
        throw new BuildInvalid("That agent connection is unavailable");
      }
      if (!connection.repos.includes(request.repo)) {
        throw new BuildInvalid(
          `That agent is not connected to ${request.repo}`,
        );
      }
      const model = readModel(request.project, modelSnapshot.data());
      const move = model.moves.find((item) => item.id === request.moveId);
      if (!move || move.status !== "open") {
        throw new BuildInvalid(
          "Only an open next move can be handed to an agent",
        );
      }
      const existing = await transaction.get(
        tasks(database, request.project)
          .where("moveId", "==", request.moveId)
          .limit(20),
      );
      const alreadyOpen = existing.docs.some((document) => {
        const parsed = parseTask(document.data());
        return parsed !== null && taskIsOpen(parsed);
      });
      if (alreadyOpen) {
        throw new BuildInvalid("This move is already with an agent");
      }
      const created: AgentTask = agentTaskSchema.parse({
        id,
        ownerId: request.project.ownerId,
        projectId: request.project.projectId,
        moveId: request.moveId,
        moveText: move.text,
        goalIds: move.goalIds,
        repo: request.repo,
        note: request.note ?? null,
        requestedBy: actorId,
        connectionId: connection.id,
        connectionOwnerId: connection.builderId,
        runner: connection.runner,
        status: "proposed",
        externalId: null,
        externalUrl: null,
        artifactUrl: null,
        summary: null,
        reviewDraftId: null,
        revision: 1,
        createdAt: now,
        updatedAt: now,
        history: [
          {
            at: now,
            by: actorId,
            status: "proposed",
            note: request.note ?? null,
          },
        ],
      });
      transaction.set(tasks(database, request.project).doc(id), created);
      return created;
    });
    if (task.connectionOwnerId !== actorId) {
      return task;
    }
    return decideAgentTask(actorId, {
      project: request.project,
      taskId: task.id,
      expectedRevision: task.revision,
      decision: "start",
    });
  }

  async function transition(
    actorId: string,
    reference: ProjectReference,
    taskId: string,
    expectedRevision: number | null,
    status: (task: AgentTask, canEdit: boolean) => AgentTaskStatus,
    patch: Partial<AgentTask>,
    note: string | null,
    onModel?: (
      task: AgentTask,
    ) => ((model: ProjectModel) => ProjectModel) | null,
  ): Promise<AgentTask> {
    return database.runTransaction(async (transaction) => {
      const context = await requireProjectContext(
        transaction,
        reference,
        actorId,
        database,
      );
      const target = tasks(database, reference).doc(taskId);
      const current = parseTask((await transaction.get(target)).data());
      if (!current) {
        throw new BuildForbidden("Task is unavailable");
      }
      if (expectedRevision !== null && current.revision !== expectedRevision) {
        throw new BuildConflict("This task changed. Reload before deciding.");
      }
      const nextState = status(current, context.access === "edit");
      const at = dependencies.now().toISOString();
      const next = agentTaskSchema.parse({
        ...current,
        ...patch,
        status: nextState,
        revision: current.revision + 1,
        updatedAt: at,
        history: [
          ...current.history,
          { at, by: actorId, status: nextState, note },
        ].slice(-50),
      });
      const modelUpdate = onModel?.(next) ?? null;
      if (modelUpdate) {
        await updateModelInTransaction(
          transaction,
          reference,
          modelUpdate,
          database,
        );
      }
      transaction.set(target, next);
      return next;
    });
  }

  async function loadConnection(
    task: AgentTask,
  ): Promise<AgentConnectionRecord> {
    const record = parseConnection(
      (
        await connections(database, task.connectionOwnerId)
          .doc(task.connectionId)
          .get()
      ).data(),
    );
    if (!record || record.revokedAt) {
      throw new BuildInvalid("That agent connection was revoked");
    }
    return record;
  }

  async function startRun(
    actorId: string,
    reference: ProjectReference,
    task: AgentTask,
  ): Promise<AgentTask> {
    const runner = runners.get(task.runner);
    if (!runner) {
      throw new BuildInvalid(`No runner for ${task.runner}`);
    }
    try {
      const connection = await loadConnection(task);
      const [modelRead, names] = await Promise.all([
        modelDocument(reference, database).get(),
        builderNames([task.requestedBy], database),
      ]);
      const model = readModel(reference, modelRead.data());
      const move = model.moves.find((item) => item.id === task.moveId);
      if (!move) {
        throw new BuildInvalid("The next move no longer exists");
      }
      const titleSnapshot = await projectDocument(
        reference.ownerId,
        reference.projectId,
        database,
      ).get();
      const prompt = buildTaskPrompt({
        taskId: task.id,
        projectTitle:
          projectTitleSchema.safeParse(titleSnapshot.data()).data?.title ??
          reference.projectId,
        repo: task.repo,
        move,
        goals: model.goals,
        note: task.note,
        requestedByName: names.get(task.requestedBy) ?? "a Project owner",
      });
      const started = await runner.start(decrypt(connection), {
        repo: task.repo,
        title: task.moveText,
        prompt,
      });
      return await transition(
        actorId,
        reference,
        task.id,
        null,
        () => "started",
        { externalId: started.externalId, externalUrl: started.url },
        "Agent run started",
      );
    } catch (error) {
      const message =
        error instanceof RunnerFailed || error instanceof BuildInvalid
          ? error.message
          : "The agent could not be started";
      await transition(
        actorId,
        reference,
        task.id,
        null,
        () => "failed",
        { summary: message },
        message,
        () => (model) => ({
          ...model,
          moves: model.moves.map((move) =>
            move.id === task.moveId && move.status === "tasked"
              ? { ...move, status: "open" }
              : move,
          ),
        }),
      );
      throw new BuildInvalid(message);
    }
  }

  async function recordReturn(
    actorId: string,
    reference: ProjectReference,
    task: AgentTask,
    artifactUrl: string,
    summary: string | null,
    expectedRevision: number | null,
  ): Promise<AgentTask> {
    const draftId = await drafts.write(task.connectionOwnerId, {
      projectId: reference.projectId,
      title: `Agent: ${task.moveText}`.slice(0, 200),
      artifactUrl,
      summary,
      sourceRef: `agent-task:${task.id}`,
    });
    return transition(
      actorId,
      reference,
      task.id,
      expectedRevision,
      (current, canEdit) =>
        rule(() =>
          nextStatus(current, "returned", { actorId, canEditProject: canEdit }),
        ),
      { artifactUrl, summary, reviewDraftId: draftId },
      "Result returned",
    );
  }

  async function decideAgentTask(
    actorId: string,
    decision: DecideAgentTask,
  ): Promise<AgentTask> {
    const reference = decision.project;
    if (decision.decision === "returned") {
      const current = await readTask(actorId, reference, decision.taskId);
      rule(() =>
        nextStatus(current, "returned", { actorId, canEditProject: true }),
      );
      return recordReturn(
        actorId,
        reference,
        current,
        decision.artifactUrl,
        decision.summary ?? null,
        decision.expectedRevision,
      );
    }
    const kind = decision.decision;
    const updated = await transition(
      actorId,
      reference,
      decision.taskId,
      decision.expectedRevision,
      (current, canEdit) =>
        rule(() =>
          nextStatus(current, kind, { actorId, canEditProject: canEdit }),
        ),
      {},
      decision.note ?? null,
      (task) => {
        if (kind === "start") {
          return (model) => markMoveTasked(model, task.moveId);
        }
        if (kind === "accept") {
          return (model) => ({
            ...model,
            moves: model.moves.map((move) =>
              move.id === task.moveId
                ? { ...move, status: "done", closedAt: task.updatedAt }
                : move,
            ),
          });
        }
        return (model) => ({
          ...model,
          moves: model.moves.map((move) =>
            move.id === task.moveId && move.status === "tasked"
              ? { ...move, status: "open" }
              : move,
          ),
        });
      },
    );
    return kind === "start" ? startRun(actorId, reference, updated) : updated;
  }

  async function readTask(
    actorId: string,
    reference: ProjectReference,
    taskId: string,
  ): Promise<AgentTask> {
    return database.runTransaction(async (transaction) => {
      await requireProjectContext(transaction, reference, actorId, database);
      const task = parseTask(
        (await transaction.get(tasks(database, reference).doc(taskId))).data(),
      );
      if (!task) {
        throw new BuildForbidden("Task is unavailable");
      }
      return task;
    });
  }

  /** Asks the agent platform how a started task is going. Only the connection owner's key is used. */
  async function syncAgentTask(
    actorId: string,
    reference: ProjectReference,
    taskId: string,
  ): Promise<AgentTask> {
    const task = await readTask(actorId, reference, taskId);
    if (
      task.status !== "started" ||
      !task.externalId ||
      task.connectionOwnerId !== actorId
    ) {
      return task;
    }
    const runner = runners.get(task.runner);
    if (!runner) {
      return task;
    }
    const connection = await loadConnection(task);
    const result = await runner.poll(decrypt(connection), task.externalId);
    if (result.state === "returned" && result.artifactUrl) {
      return recordReturn(
        actorId,
        reference,
        task,
        result.artifactUrl,
        result.summary,
        null,
      );
    }
    if (result.state === "failed") {
      return transition(
        actorId,
        reference,
        task.id,
        null,
        () => "failed",
        { summary: result.summary },
        "Agent run failed",
        () => (model) => ({
          ...model,
          moves: model.moves.map((move) =>
            move.id === task.moveId && move.status === "tasked"
              ? { ...move, status: "open" }
              : move,
          ),
        }),
      );
    }
    return task;
  }

  async function listAgentTasks(
    actorId: string,
    reference: ProjectReference,
  ): Promise<AgentTask[]> {
    return database.runTransaction(async (transaction) => {
      await requireProjectContext(transaction, reference, actorId, database);
      const snapshot = await transaction.get(
        tasks(database, reference).orderBy("updatedAt", "desc").limit(50),
      );
      return snapshot.docs.flatMap((document) => {
        const task = parseTask(document.data());
        return task ? [task] : [];
      });
    });
  }

  return {
    connectAgent,
    revokeAgent,
    listAgentConnections,
    listProjectConnections,
    requestAgentTask,
    decideAgentTask,
    syncAgentTask,
    listAgentTasks,
    taskIsOpen,
  };
}

export type DelegationService = ReturnType<typeof createDelegationService>;

let defaultService: DelegationService | null = null;

/** Lazily wired so importing a route never needs credentials. */
export async function delegation(): Promise<DelegationService> {
  if (!defaultService) {
    const { createManualWorkEntry } =
      await import("@/services/workEntryService");
    defaultService = createDelegationService({
      database: adminDb,
      runners: defaultRunners(),
      now: () => new Date(),
      drafts: {
        async write(builderId, draft) {
          const entry = await createManualWorkEntry(builderId, {
            projectId: draft.projectId,
            source: "agent",
            title: draft.title,
            visibility: "private",
            agentDrafted: true,
            annotation: draft.summary ?? undefined,
            evidenceLinks: [draft.artifactUrl],
            sourceRef: draft.sourceRef,
          });
          return entry.id;
        },
      },
    });
  }
  return defaultService;
}
