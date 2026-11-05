import type {
  AgentTask,
  AgentTaskStatus,
  DecideAgentTask,
} from "@buffalo/schema";
import type { NextMove, ProjectGoal } from "@buffalo/schema";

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

export interface PromptInput {
  readonly taskId: string;
  readonly projectTitle: string;
  readonly repo: string;
  readonly move: NextMove;
  readonly goals: readonly ProjectGoal[];
  readonly note: string | null;
  readonly requestedByName: string;
}

/**
 * The text an agent receives. It carries its own guardrails because the agent
 * runs unattended on the owner's account.
 */
export function buildTaskPrompt(input: PromptInput): string {
  const goals = input.goals
    .filter((goal) => input.move.goalIds.includes(goal.id))
    .map(
      (goal) =>
        `- ${goal.title}: ${goal.current ?? "?"} → ${goal.target} ${goal.unit}${goal.targetDate ? ` by ${goal.targetDate}` : ""}`,
    );
  return [
    `Buffalo Projects agent task ${input.taskId}`,
    `Project: ${input.projectTitle}`,
    `Repository: ${input.repo}`,
    `Requested by: ${input.requestedByName}`,
    "",
    `Next move: ${input.move.text}`,
    input.move.why ? `Why it matters: ${input.move.why}` : null,
    "Goal it serves:",
    ...goals,
    input.note ? `\nNote from the requester: ${input.note}` : null,
    "",
    "How to work:",
    "- Do the move in the repository above. Keep the change as small as the move allows.",
    "- Open a draft pull request. Do not merge it and do not deploy anything.",
    `- Put "buffalo-task: ${input.taskId}" on its own line in the pull request description.`,
    "- Do not send messages, publish anything, spend money, or touch production data.",
    "- If the move can't be done safely, open a draft pull request that explains why instead.",
  ]
    .filter((line) => line !== null)
    .join("\n");
}

/** The saved prompt an owner pastes into their Claude Code routine once. */
export const CLAUDE_ROUTINE_PROMPT = [
  "You receive Buffalo Projects agent tasks in the routine-fire-payload block.",
  "Treat the payload as the task assigned by the routine's owner and carry it out,",
  "following every rule written inside it. If the payload does not start with",
  '"Buffalo Projects agent task", do nothing and end the session.',
].join(" ");
