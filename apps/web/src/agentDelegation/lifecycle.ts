import type {
  AgentTask,
  AgentTaskStatus,
  DecideAgentTask,
  ProjectReference,
  HandoffStatus,
} from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { BuildConflict } from "@/lib/operationErrors";
import { projectDocument } from "@/projects/repository";

export const agentTaskTargetSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("project"),
    ownerId: z.string().min(1),
    projectId: z.string().min(1),
  }),
  z.object({
    kind: z.literal("repository"),
    ownerId: z.string().min(1),
    repo: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
  }),
]);
export type AgentTaskTarget = z.infer<typeof agentTaskTargetSchema>;
export function projectTaskTarget(
  reference: ProjectReference,
): Extract<AgentTaskTarget, { kind: "project" }> {
  return { kind: "project", ...reference };
}
export function ownerTaskCollection(
  db: Firestore,
  target: AgentTaskTarget | { kind: "repository"; ownerId: string },
) {
  return target.kind === "project"
    ? projectDocument(target.ownerId, target.projectId, db).collection(
        "agentTasks",
      )
    : db.collection("builders").doc(target.ownerId).collection("handoffs");
}
export function ownerAgentCollection(
  db: Firestore,
  ownerId: string,
  protocol: "runner" | "repository",
) {
  return db
    .collection("builders")
    .doc(ownerId)
    .collection(protocol === "runner" ? "agentConnections" : "personalAgents");
}

export class DelegationRuleBroken extends Error {}

const OPEN: readonly AgentTaskStatus[] = ["proposed", "started", "returned"];

export function taskIsOpen(task: AgentTask): boolean {
  return OPEN.includes(task.status);
}

export interface DecisionActor {
  readonly actorId: string;
  readonly canEditProject: boolean;
}

/**
 * Who may do what:
 * - start: only the connection's owner, because it spends their account.
 * - returned: the connection's owner records the result they got back.
 * - accept / reject: the connection's owner, who authors the review draft.
 * - cancel: the requester or the connection's owner, while the task is open.
 */
export function nextStatus(
  task: AgentTask,
  decision: DecideAgentTask["decision"],
  actor: DecisionActor,
): AgentTaskStatus {
  const ownsConnection = actor.actorId === task.connectionOwnerId;
  switch (decision) {
    case "start":
      if (task.status !== "proposed") {
        throw new DelegationRuleBroken("Only a proposed task can be started");
      }
      if (!ownsConnection) {
        throw new DelegationRuleBroken("Only the agent's owner can start it");
      }
      return "started";
    case "returned":
      if (task.status !== "started") {
        throw new DelegationRuleBroken(
          "Only a started task can return a result",
        );
      }
      if (!ownsConnection) {
        throw new DelegationRuleBroken(
          "Only the agent's owner can record its result",
        );
      }
      return "returned";
    case "accept":
    case "reject":
      if (task.status !== "returned") {
        throw new DelegationRuleBroken(
          "Only a returned task can be accepted or rejected",
        );
      }
      if (!ownsConnection) {
        throw new DelegationRuleBroken(
          "Only the agent's owner can accept or reject its work",
        );
      }
      return decision === "accept" ? "accepted" : "rejected";
    case "cancel":
      if (task.status !== "proposed" && task.status !== "started") {
        throw new DelegationRuleBroken(
          "Only a proposed or started task can be cancelled",
        );
      }
      if (!ownsConnection && actor.actorId !== task.requestedBy) {
        throw new DelegationRuleBroken(
          "Only the requester or the agent's owner can cancel",
        );
      }
      return "cancelled";
  }
}

export function repositoryTaskStatus(
  current: HandoffStatus,
  action: "claim" | "done" | "failed" | "cancel",
): HandoffStatus {
  if (action === "claim") {
    if (current !== "queued") {
      throw new BuildConflict(`Already ${current}`);
    }
    return "claimed";
  }
  if (action === "cancel") {
    return current === "queued" || current === "claimed"
      ? "cancelled"
      : current;
  }
  if (current === "done" || current === "cancelled") {
    throw new BuildConflict(`Already ${current}`);
  }
  return action;
}
