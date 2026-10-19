import { z } from "zod";

// Shared Project status as GET /api/projects/{id}/status and
// GET /api/projects/status return it (apps/web/src/projectStatus/contracts.ts).
// The fields the text rendering reads are pinned; anything the server adds
// later passes through to the agent unchanged.

const waitingOnSchema = z.union([
  z.looseObject({ kind: z.literal("member"), builderId: z.string() }),
  z.looseObject({ kind: z.literal("outside"), label: z.string() }),
]);

export const projectStatusSchema = z.looseObject({
  project: z.looseObject({
    id: z.string(),
    ownerId: z.string(),
    title: z.string(),
    href: z.string(),
  }),
  viewer: z.looseObject({
    builderId: z.string(),
    role: z.string(),
    canEditModel: z.boolean(),
  }),
  modelEnabled: z.boolean(),
  modelRevision: z.number().int().nullable(),
  shipped: z.array(
    z.looseObject({
      title: z.string(),
      builderId: z.string().nullable(),
      at: z.string(),
    }),
  ),
  inProgress: z.array(
    z.union([
      z.looseObject({
        kind: z.literal("move"),
        moveId: z.string(),
        text: z.string(),
        assigneeId: z.string().nullable(),
        agent: z
          .looseObject({ runner: z.string(), status: z.string() })
          .nullable(),
      }),
      z.looseObject({
        kind: z.literal("agent"),
        builderId: z.string(),
        agent: z.string(),
        summary: z.string(),
      }),
    ]),
  ),
  blocked: z.array(
    z.looseObject({
      moveId: z.string(),
      text: z.string(),
      blockedOn: z.string(),
      assigneeId: z.string().nullable(),
    }),
  ),
  waitingOn: z.array(
    z.union([
      z.looseObject({
        kind: z.literal("move"),
        moveId: z.string(),
        text: z.string(),
        waitingOn: waitingOnSchema,
        reason: z.string().nullable(),
        assigneeId: z.string().nullable(),
      }),
      z.looseObject({
        kind: z.literal("agentTask"),
        taskId: z.string(),
        moveId: z.string(),
        text: z.string(),
        waitingOn: waitingOnSchema,
        action: z.string(),
      }),
    ]),
  ),
  members: z.array(
    z.looseObject({
      builderId: z.string(),
      name: z.string(),
      role: z.string(),
    }),
  ),
  needsViewer: z.number().int().min(0),
  assignedToViewer: z.number().int().min(0),
  lastActivityAt: z.string().nullable(),
});
export type ProjectStatus = z.output<typeof projectStatusSchema>;

export const projectStatusResponseSchema = z.looseObject({
  status: projectStatusSchema,
});

export const teamStatusResponseSchema = z.looseObject({
  projects: z.array(projectStatusSchema),
  omitted: z.number().int().min(0),
});
export type TeamStatus = z.output<typeof teamStatusResponseSchema>;

const SHIPPED_SHOWN = 5;

function nameOf(status: ProjectStatus, builderId: string | null): string {
  if (builderId === null) return "unassigned";
  if (builderId === status.viewer.builderId) return "you";
  return (
    status.members.find((member) => member.builderId === builderId)?.name ??
    "a former member"
  );
}

function waitingLabel(
  status: ProjectStatus,
  waitingOn: z.output<typeof waitingOnSchema>,
): string {
  return waitingOn.kind === "member"
    ? nameOf(status, waitingOn.builderId)
    : `${waitingOn.label} (outside the Project)`;
}

function isOnViewer(
  status: ProjectStatus,
  waitingOn: z.output<typeof waitingOnSchema>,
): boolean {
  return (
    waitingOn.kind === "member" &&
    waitingOn.builderId === status.viewer.builderId
  );
}

function waitingLine(
  status: ProjectStatus,
  item: ProjectStatus["waitingOn"][number],
): string {
  if (item.kind === "agentTask") {
    return `${item.action} agent task ${item.taskId} for "${item.text}" (move ${item.moveId}) — waiting on ${waitingLabel(status, item.waitingOn)}`;
  }
  const reason = item.reason ? `: ${item.reason}` : "";
  return `"${item.text}" (move ${item.moveId}, assigned to ${nameOf(status, item.assigneeId)}) — waiting on ${waitingLabel(status, item.waitingOn)}${reason}`;
}

function headline(status: ProjectStatus): string {
  const counts = [
    `${status.needsViewer} waiting on you`,
    `${status.blocked.length} blocked`,
    `${status.assignedToViewer} assigned to you`,
  ];
  return `${status.project.title} (${status.project.id}; you are ${status.viewer.role.replace("_", "-")}) — ${counts.join(", ")}`;
}

/** Viewer-first text: what waits on the reader, then what is stuck, then the rest. */
export function renderProjectStatus(status: ProjectStatus): string {
  const lines = [headline(status)];
  const section = (title: string, items: string[]) => {
    if (items.length === 0) return;
    lines.push("", `${title}:`, ...items.map((item) => `- ${item}`));
  };
  const onViewer = status.waitingOn.filter((item) =>
    isOnViewer(status, item.waitingOn),
  );
  const onOthers = status.waitingOn.filter(
    (item) => !isOnViewer(status, item.waitingOn),
  );
  section(
    "Waiting on you",
    onViewer.map((item) => waitingLine(status, item)),
  );
  section(
    "Blocked",
    status.blocked.map(
      (item) =>
        `"${item.text}" (move ${item.moveId}, assigned to ${nameOf(status, item.assigneeId)}) — ${item.blockedOn}`,
    ),
  );
  section(
    "Waiting on others",
    onOthers.map((item) => waitingLine(status, item)),
  );
  section(
    "In progress",
    status.inProgress.map((item) =>
      item.kind === "move"
        ? `"${item.text}" (move ${item.moveId}, ${nameOf(status, item.assigneeId)})${item.agent ? ` — ${item.agent.runner} agent ${item.agent.status}` : ""}`
        : `${item.builderId === status.viewer.builderId ? "your" : `${nameOf(status, item.builderId)}'s`} ${item.agent} session: ${item.summary}`,
    ),
  );
  section(
    "Shipped in the last 14 days",
    status.shipped
      .slice(0, SHIPPED_SHOWN)
      .map(
        (item) =>
          `${item.title} — ${item.builderId ? nameOf(status, item.builderId) : "the team"}, ${item.at.slice(0, 10)}`,
      ),
  );
  if (status.shipped.length > SHIPPED_SHOWN) {
    lines.push(`  …and ${status.shipped.length - SHIPPED_SHOWN} more`);
  }
  lines.push(
    "",
    `Members: ${status.members.map((member) => `${member.builderId === status.viewer.builderId ? "you" : member.name} (${member.role.replace("_", "-")})`).join(", ")}`,
    status.modelEnabled
      ? `Project model: revision ${status.modelRevision ?? 0}. Keep it current with buffalo.project_model_change (assignMove, setMoveBlocked).`
      : "Project model: not enabled for this Project, so moves, blockers and agent work are not shown.",
  );
  return lines.join("\n");
}

/** One line per Project in server order (what waits on the reader first). */
export function renderTeamStatus(team: TeamStatus): string {
  if (team.projects.length === 0) {
    return "You are not a member of any Buffalo Project yet.";
  }
  const lines = team.projects.map((status) => {
    const first = status.waitingOn.find((item) =>
      isOnViewer(status, item.waitingOn),
    );
    const next = first ? `\n  next for you: ${waitingLine(status, first)}` : "";
    return `- ${headline(status)}${next}`;
  });
  if (team.omitted > 0) {
    lines.push(
      `…${team.omitted} more Project(s) not read; ask for one by projectId with buffalo.project_status.`,
    );
  }
  return lines.join("\n");
}
