import type { CliOptions } from "./cliOptions.js";
import { CliActionError, printJson } from "./cliOutput.js";
import { mustRequest, requireConnection } from "./projectModelCommands.js";

// Shared Project status as GET /api/projects/{id}/status and
// GET /api/projects/status return it (apps/web/src/projectStatus/contracts.ts).
// Only the fields printed here are typed; --json prints the server's object.

type WaitingOn =
  | { kind: "member"; builderId: string }
  | { kind: "outside"; label: string };

type WaitingItem =
  | {
      kind: "move";
      moveId: string;
      text: string;
      waitingOn: WaitingOn;
      reason: string | null;
      assigneeId: string | null;
    }
  | {
      kind: "agentTask";
      taskId: string;
      moveId: string;
      text: string;
      waitingOn: WaitingOn;
      action: string;
    };

type InProgressItem =
  | {
      kind: "move";
      moveId: string;
      text: string;
      assigneeId: string | null;
      agent: { runner: string; status: string } | null;
    }
  | { kind: "agent"; builderId: string; agent: string; summary: string };

export interface ProjectStatus {
  project: { id: string; title: string };
  viewer: { builderId: string; role: string };
  modelEnabled: boolean;
  shipped: { title: string; builderId: string | null; at: string }[];
  inProgress: InProgressItem[];
  blocked: {
    moveId: string;
    text: string;
    blockedOn: string;
    assigneeId: string | null;
  }[];
  waitingOn: WaitingItem[];
  members: { builderId: string; name: string; role: string }[];
  needsViewer: number;
  assignedToViewer: number;
}

export interface TeamStatus {
  projects: ProjectStatus[];
  omitted: number;
}

const SHIPPED_SHOWN = 3;

function nameOf(status: ProjectStatus, builderId: string | null): string {
  if (builderId === null) return "unassigned";
  if (builderId === status.viewer.builderId) return "you";
  return (
    status.members.find((member) => member.builderId === builderId)?.name ??
    "a former member"
  );
}

function onViewer(status: ProjectStatus, item: WaitingItem): boolean {
  return (
    item.waitingOn.kind === "member" &&
    item.waitingOn.builderId === status.viewer.builderId
  );
}

function waitingText(status: ProjectStatus, item: WaitingItem): string {
  const who =
    item.waitingOn.kind === "member"
      ? nameOf(status, item.waitingOn.builderId)
      : item.waitingOn.label;
  if (item.kind === "agentTask") {
    return `${item.action} agent task for "${item.text}" (${item.taskId}), on ${who}`;
  }
  const reason = item.reason ? ` - ${item.reason}` : "";
  return `${item.text} (${item.moveId}), on ${who}${reason}`;
}

function blockedText(
  status: ProjectStatus,
  item: ProjectStatus["blocked"][number],
): string {
  return `${item.text} (${item.moveId}) - ${item.blockedOn} [${nameOf(status, item.assigneeId)}]`;
}

function counts(status: ProjectStatus): string {
  const parts = [
    status.needsViewer > 0 ? `${status.needsViewer} waiting on you` : null,
    status.blocked.length > 0 ? `${status.blocked.length} blocked` : null,
    status.assignedToViewer > 0
      ? `${status.assignedToViewer} assigned to you`
      : null,
  ].filter((part): part is string => part !== null);
  return parts.length > 0 ? parts.join(", ") : "nothing waiting on you";
}

/** One Project: what waits on you and what is stuck first, then the rest. */
export function formatProjectStatus(status: ProjectStatus): string {
  const lines = [
    `${status.project.title} (${status.project.id}) - you are ${status.viewer.role.replace("_", "-")}; ${counts(status)}`,
  ];
  const row = (label: string, text: string) =>
    lines.push(`  ${label.padEnd(15)}${text}`);
  for (const item of status.waitingOn.filter((entry) => onViewer(status, entry))) {
    row("waiting on you", waitingText(status, item));
  }
  for (const item of status.blocked) {
    row("blocked", blockedText(status, item));
  }
  for (const item of status.waitingOn.filter((entry) => !onViewer(status, entry))) {
    row("waiting", waitingText(status, item));
  }
  for (const item of status.inProgress) {
    row(
      "in progress",
      item.kind === "move"
        ? `${item.text} (${item.moveId}) [${nameOf(status, item.assigneeId)}]${item.agent ? ` ${item.agent.runner} ${item.agent.status}` : ""}`
        : `${nameOf(status, item.builderId)} via ${item.agent}: ${item.summary}`,
    );
  }
  for (const item of status.shipped.slice(0, SHIPPED_SHOWN)) {
    row(
      "shipped",
      `${item.title} (${item.builderId ? nameOf(status, item.builderId) : "team"}, ${item.at.slice(0, 10)})`,
    );
  }
  if (status.shipped.length > SHIPPED_SHOWN) {
    row("", `+${status.shipped.length - SHIPPED_SHOWN} more shipped in 14 days`);
  }
  if (!status.modelEnabled) {
    lines.push("  Moves and blockers are off for this Project.");
  }
  return lines.join("\n");
}

/** Every Project in server order; only what needs you is expanded. */
export function formatTeamStatus(team: TeamStatus): string {
  if (team.projects.length === 0) {
    return "You are not on any Buffalo Project yet.";
  }
  const lines: string[] = [];
  for (const status of team.projects) {
    lines.push(`${status.project.title} (${status.project.id}) - ${counts(status)}`);
    for (const item of status.waitingOn.filter((entry) => onViewer(status, entry))) {
      lines.push(`  waiting on you  ${waitingText(status, item)}`);
    }
    for (const item of status.blocked) {
      lines.push(`  blocked         ${blockedText(status, item)}`);
    }
  }
  if (team.omitted > 0) {
    lines.push(
      `+${team.omitted} more Project(s) not shown; run \`buffalo status <projectId>\`.`,
    );
  }
  return lines.join("\n");
}

/**
 * `buffalo status [project]`: one Project's shared status, or every Project
 * you are on when no Project is named. Uses your session or BUFFALO_TOKEN.
 */
export async function statusCommand(
  projectArg: string | undefined,
  options: CliOptions,
): Promise<number> {
  const api = await requireConnection(options);
  const projectId = projectArg ?? options.project;
  if (!projectId) {
    const team = await mustRequest<TeamStatus>(
      api,
      "read your Projects' status",
      "GET",
      "/api/projects/status",
    );
    if (options.json) {
      printJson({ ok: true, ...team });
    } else {
      console.log(formatTeamStatus(team));
    }
    return 0;
  }
  let response: { status: ProjectStatus };
  try {
    response = await mustRequest<{ status: ProjectStatus }>(
      api,
      "read the Project status",
      "GET",
      `/api/projects/${encodeURIComponent(projectId)}/status`,
    );
  } catch (error) {
    if (error instanceof CliActionError && error.status === 404) {
      throw new CliActionError({
        error: `No Project ${projectId} that you are on.`,
        next: "Run `buffalo status` to list the Projects you are a member of.",
        status: 404,
      });
    }
    throw error;
  }
  if (options.json) {
    printJson({ ok: true, status: response.status });
  } else {
    console.log(formatProjectStatus(response.status));
  }
  return 0;
}
