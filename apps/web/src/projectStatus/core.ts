import {
  SHIPPED_WINDOW_DAYS,
  type BlockedItem,
  type InProgressItem,
  type MemberActivity,
  type MemberRole,
  type ProjectStatus,
  type ShippedItem,
  type StatusMember,
  type StatusWaitingOn,
  type WaitingItem,
} from "./contracts";

import type { AgentTaskStatus } from "@/agentDelegation/contracts";
import type {
  NextMove,
  PresenceSession,
  ProjectModel,
} from "@/projectModel/contracts";
import { livePresence, rankMoves } from "@/projectModel/core";

// Pure composition of one Project's shared status: what shipped, what is
// moving, what is stuck and on whom, and when each member was last active.
// Everything here is already authorized for the viewer; this module only
// arranges it. Model-derived parts are absent when the model is off.

const DAY_MS = 86_400_000;
const MAX_SHIPPED = 20;

export interface StatusMemberInput {
  readonly builderId: string;
  readonly role: MemberRole;
  readonly name: string | null;
  readonly handle: string | null;
  readonly profilePublic: boolean;
  readonly disabled: boolean;
}

/** A WorkEntry the viewer may read on this Project. */
export interface StatusEntryInput {
  readonly id: string;
  readonly builderId: string;
  readonly title: string;
  readonly occurredAt: Date;
  readonly agentDrafted?: boolean;
}

export interface StatusTaskInput {
  readonly id: string;
  readonly moveId: string;
  readonly moveText: string;
  readonly status: AgentTaskStatus;
  readonly runner: string;
  readonly connectionOwnerId: string;
  readonly history: readonly {
    readonly at: string;
    readonly by: string;
    readonly status: AgentTaskStatus;
  }[];
}

export interface ProjectStatusInput {
  readonly project: {
    readonly id: string;
    readonly ownerId: string;
    readonly title: string;
  };
  readonly viewerId: string;
  /** Storage owner first, then co-owners, then collaborators. */
  readonly members: readonly StatusMemberInput[];
  readonly entries: readonly StatusEntryInput[];
  /** Null when the Project model is off for this viewer. */
  readonly model: ProjectModel | null;
  readonly presence: readonly PresenceSession[];
  readonly tasks: readonly StatusTaskInput[];
  readonly now: Date;
}

/**
 * A member's profile link, shown only when that member's own profile is
 * public, matching the public credit rule: a private or link-only member is
 * never linked, even for other members.
 */
export function memberProfileHref(member: StatusMemberInput): string | null {
  if (!member.profilePublic || member.disabled || !member.handle) {
    return null;
  }
  return `/b/${encodeURIComponent(member.handle)}`;
}

function waitingOnFor(
  waitingOn: NonNullable<NextMove["waitingOn"]>,
): StatusWaitingOn {
  return "builderId" in waitingOn
    ? { kind: "member", builderId: waitingOn.builderId }
    : { kind: "outside", label: waitingOn.label };
}

function isWaitingTask(status: AgentTaskStatus): boolean {
  return status === "proposed" || status === "returned";
}

function isOpenTask(status: AgentTaskStatus): boolean {
  return isWaitingTask(status) || status === "started";
}

interface MoveBuckets {
  readonly inProgress: InProgressItem[];
  readonly blocked: BlockedItem[];
  readonly waitingOn: WaitingItem[];
}

/**
 * Every open move lands in exactly one bucket, in ranked order: a named wait
 * first, then a blocker, then an agent task waiting to start or be reviewed,
 * otherwise in progress.
 */
export function bucketMoves(
  model: ProjectModel,
  tasks: readonly StatusTaskInput[],
): MoveBuckets {
  const openTasks = new Map<string, StatusTaskInput>();
  for (const task of tasks) {
    if (isOpenTask(task.status) && !openTasks.has(task.moveId)) {
      openTasks.set(task.moveId, task);
    }
  }
  const buckets: MoveBuckets = { inProgress: [], blocked: [], waitingOn: [] };
  for (const move of rankMoves(model)) {
    const task = openTasks.get(move.id);
    if (move.waitingOn) {
      buckets.waitingOn.push({
        kind: "move",
        moveId: move.id,
        text: move.text,
        waitingOn: waitingOnFor(move.waitingOn),
        reason: move.blockedOn,
        assigneeId: move.assigneeId,
      });
    } else if (move.blockedOn) {
      buckets.blocked.push({
        moveId: move.id,
        text: move.text,
        blockedOn: move.blockedOn,
        assigneeId: move.assigneeId,
      });
    } else if (task && isWaitingTask(task.status)) {
      buckets.waitingOn.push({
        kind: "agentTask",
        taskId: task.id,
        moveId: move.id,
        text: move.text,
        waitingOn: { kind: "member", builderId: task.connectionOwnerId },
        action: task.status === "proposed" ? "start" : "review",
      });
    } else {
      buckets.inProgress.push({
        kind: "move",
        moveId: move.id,
        text: move.text,
        assigneeId: move.assigneeId,
        tasked: move.status === "tasked",
        agent: task
          ? {
              runner: task.runner,
              builderId: task.connectionOwnerId,
              status: task.status,
            }
          : null,
      });
    }
  }
  return buckets;
}

/** Entries from the last 14 days and moves closed as done in that window. */
export function shippedSince(
  entries: readonly StatusEntryInput[],
  model: ProjectModel | null,
  now: Date,
): ShippedItem[] {
  const cutoff = now.getTime() - SHIPPED_WINDOW_DAYS * DAY_MS;
  const fromEntries: ShippedItem[] = entries.flatMap((entry) => {
    const at = entry.occurredAt.getTime();
    return entry.agentDrafted || !Number.isFinite(at) || at < cutoff
      ? []
      : [
          {
            kind: "entry" as const,
            id: entry.id,
            title: entry.title,
            builderId: entry.builderId,
            at: entry.occurredAt.toISOString(),
          },
        ];
  });
  const fromMoves: ShippedItem[] = (model?.moves ?? []).flatMap((move) =>
    move.status === "done" &&
    move.closedAt &&
    Date.parse(move.closedAt) >= cutoff
      ? [
          {
            kind: "move" as const,
            id: move.id,
            title: move.text,
            builderId: move.assigneeId,
            at: move.closedAt,
          },
        ]
      : [],
  );
  return [...fromEntries, ...fromMoves]
    .sort((left, right) => right.at.localeCompare(left.at))
    .slice(0, MAX_SHIPPED);
}

function later(
  current: MemberActivity | undefined,
  next: MemberActivity,
): MemberActivity {
  return !current || next.at > current.at ? next : current;
}

/** The most recent thing each member did that the viewer may see. */
export function lastActivityByMember(
  input: Pick<
    ProjectStatusInput,
    "entries" | "model" | "presence" | "tasks" | "members"
  >,
): Map<string, MemberActivity> {
  const memberIds = new Set(input.members.map((member) => member.builderId));
  const latest = new Map<string, MemberActivity>();
  const record = (builderId: string, activity: MemberActivity) => {
    if (memberIds.has(builderId) && !Number.isNaN(Date.parse(activity.at))) {
      latest.set(builderId, later(latest.get(builderId), activity));
    }
  };
  for (const entry of input.entries) {
    if (entry.agentDrafted || Number.isNaN(entry.occurredAt.getTime())) {
      continue;
    }
    record(entry.builderId, {
      kind: "entry",
      label: `Logged “${entry.title}”`,
      at: entry.occurredAt.toISOString(),
    });
  }
  for (const session of input.presence) {
    record(session.builderId, {
      kind: "agent",
      label: `Their ${session.agent}: ${session.summary}`,
      at: session.reportedAt,
    });
  }
  if (input.model) {
    for (const move of input.model.moves) {
      record(move.proposedBy, {
        kind: "move",
        label: `Proposed “${move.text}”`,
        at: move.createdAt,
      });
    }
    if (input.model.updatedBy && input.model.updatedAt) {
      record(input.model.updatedBy, {
        kind: "model",
        label: "Updated goals and next moves",
        at: input.model.updatedAt,
      });
    }
  }
  for (const task of input.tasks) {
    for (const step of task.history) {
      record(step.by, {
        kind: "task",
        label: `Agent task ${step.status}: “${task.moveText}”`,
        at: step.at,
      });
    }
  }
  return latest;
}

/** Compose one Project's status for one viewer. */
export function composeProjectStatus(input: ProjectStatusInput): ProjectStatus {
  const viewer = input.members.find(
    (member) => member.builderId === input.viewerId,
  );
  if (!viewer) {
    throw new Error("The viewer is not a member of this Project");
  }
  const memberIds = new Set(input.members.map((member) => member.builderId));
  const model = input.model;
  const tasks = model ? input.tasks : [];
  const presence = model
    ? livePresence(input.presence, input.now)
        .filter((session) => memberIds.has(session.builderId))
        .sort((left, right) => right.reportedAt.localeCompare(left.reportedAt))
    : [];
  const buckets: MoveBuckets = model
    ? bucketMoves(model, tasks)
    : { inProgress: [], blocked: [], waitingOn: [] };
  const inProgress: InProgressItem[] = [
    ...buckets.inProgress,
    ...presence.map((session) => ({
      kind: "agent" as const,
      sessionId: session.sessionId,
      builderId: session.builderId,
      agent: session.agent,
      summary: session.summary,
      reportedAt: session.reportedAt,
    })),
  ];
  const activity = lastActivityByMember({
    entries: input.entries,
    model,
    presence: model ? input.presence : [],
    tasks,
    members: input.members,
  });
  const members: StatusMember[] = input.members.map((member) => ({
    builderId: member.builderId,
    name: member.disabled ? "A former member" : (member.name ?? "A member"),
    role: member.role,
    profileHref: memberProfileHref(member),
    lastActivity: activity.get(member.builderId) ?? null,
  }));
  const shipped = shippedSince(input.entries, model, input.now);
  const lastActivityAt =
    [
      ...[...activity.values()].map((item) => item.at),
      ...shipped.map((item) => item.at),
    ].sort((left, right) => right.localeCompare(left))[0] ?? null;
  return {
    project: {
      id: input.project.id,
      ownerId: input.project.ownerId,
      title: input.project.title,
      href: `/app/${encodeURIComponent(input.project.id)}`,
    },
    viewer: {
      builderId: viewer.builderId,
      role: viewer.role,
      canEditModel: model !== null && viewer.role !== "collaborator",
    },
    modelEnabled: model !== null,
    modelRevision: model?.revision ?? null,
    shipped,
    inProgress,
    blocked: buckets.blocked,
    waitingOn: buckets.waitingOn,
    members,
    needsViewer: buckets.waitingOn.filter(
      (item) =>
        item.waitingOn.kind === "member" &&
        item.waitingOn.builderId === input.viewerId,
    ).length,
    assignedToViewer: model
      ? rankMoves(model).filter((move) => move.assigneeId === input.viewerId)
          .length
      : 0,
    lastActivityAt,
    generatedAt: input.now.toISOString(),
  };
}

/**
 * Team order: what waits on the viewer first, then stuck work, then work
 * assigned to the viewer, then the most recently active.
 */
export function sortByNeedsViewer(
  statuses: readonly ProjectStatus[],
): ProjectStatus[] {
  return [...statuses].sort(
    (left, right) =>
      right.needsViewer - left.needsViewer ||
      right.blocked.length +
        right.waitingOn.length -
        (left.blocked.length + left.waitingOn.length) ||
      right.assignedToViewer - left.assignedToViewer ||
      (right.lastActivityAt ?? "").localeCompare(left.lastActivityAt ?? ""),
  );
}
