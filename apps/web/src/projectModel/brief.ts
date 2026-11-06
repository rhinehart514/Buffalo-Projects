import "server-only";

import type { PresenceView, ProjectModel } from "@buffalo/schema";
import type { AgentTask } from "@buffalo/schema";
import type { ProjectReference } from "@buffalo/schema";

import { renderBrief, type BriefTask } from "./core";
import {
  builderNames,
  requireProjectContext,
  readProjectStateInTransaction,
  type ProjectContext,
} from "./service";

import { taskIsOpen } from "@/agentDelegation/lifecycle";
import { readProjectAgentTasks } from "@/agentDelegation/taskReads";
import { adminDb } from "@/services/firebaseAdmin";

export interface ProjectBrief {
  readonly text: string;
  readonly context: ProjectContext;
  readonly model: ProjectModel;
  readonly presence: PresenceView;
  readonly tasks: readonly AgentTask[];
  readonly names: Readonly<Record<string, string>>;
}

/** Everything an agent session needs at start, plus the rendered ~1.8K-token text. */
export async function readProjectBrief(
  actorId: string,
  reference: ProjectReference,
  sessionId: string | null,
  budgetChars?: number,
  now: Date = new Date(),
): Promise<ProjectBrief> {
  const { context, model, presence, tasks } = await adminDb.runTransaction(
    async (transaction) => {
      const context = await requireProjectContext(
        transaction,
        reference,
        actorId,
      );
      const [state, tasks] = await Promise.all([
        readProjectStateInTransaction(transaction, reference, adminDb, now),
        readProjectAgentTasks(transaction, reference, adminDb),
      ]);
      return { context, ...state, tasks };
    },
  );
  const names = await builderNames([
    ...context.ownerIds,
    ...presence.sessions.map((session) => session.builderId),
    ...tasks.map((task) => task.connectionOwnerId),
  ]);
  const openTasks: BriefTask[] = tasks
    .filter((task) => taskIsOpen(task))
    .map((task) => ({
      moveId: task.moveId,
      status: task.status,
      runner: task.runner,
      connectionOwnerName: names.get(task.connectionOwnerId) ?? "an owner",
      waitingOnViewer:
        task.connectionOwnerId === actorId &&
        (task.status === "proposed" || task.status === "returned"),
    }));
  const text = renderBrief(
    {
      title: context.title,
      ownerNames: context.ownerIds.map((id) => names.get(id) ?? "owner"),
      model,
      presence,
      tasks: openTasks,
      viewerSessionId: sessionId,
      names,
      now,
    },
    budgetChars,
  );
  return {
    text,
    context,
    model,
    presence,
    tasks,
    names: Object.fromEntries(names),
  };
}
