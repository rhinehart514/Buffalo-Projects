import "server-only";

import type { PresenceView, ProjectModel } from "./contracts";
import { renderBrief, type BriefTask } from "./core";
import {
  builderNames,
  readPresence,
  readProjectModel,
  type ProjectContext,
} from "./service";

import type { AgentTask } from "@/agentDelegation/contracts";
import { delegation } from "@/agentDelegation/service";
import type { ProjectReference } from "@/building/contracts";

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
  const service = await delegation();
  const [{ context, model }, presence, tasks] = await Promise.all([
    readProjectModel(actorId, reference),
    readPresence(actorId, reference),
    service.listAgentTasks(actorId, reference),
  ]);
  const names = await builderNames([
    ...context.ownerIds,
    ...presence.sessions.map((session) => session.builderId),
    ...tasks.map((task) => task.connectionOwnerId),
    ...model.moves.flatMap((move) => [
      ...(move.assigneeId ? [move.assigneeId] : []),
      ...(move.waitingOn && "builderId" in move.waitingOn
        ? [move.waitingOn.builderId]
        : []),
    ]),
  ]);
  const openTasks: BriefTask[] = tasks
    .filter((task) => service.taskIsOpen(task))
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
