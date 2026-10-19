import {
  MAX_GOALS,
  MAX_OPEN_MOVES,
  MAX_PARTS,
  PRESENCE_TTL_MS,
  type ModelChange,
  type NextMove,
  type PresenceOverlap,
  type PresenceSession,
  type PresenceView,
  type ProjectGoal,
  type ProjectModel,
} from "./contracts";

export class ModelRuleBroken extends Error {}

export function emptyModel(ownerId: string, projectId: string): ProjectModel {
  return {
    ownerId,
    projectId,
    revision: 0,
    ambition: null,
    goals: [],
    parts: [],
    moves: [],
    updatedAt: null,
    updatedBy: null,
  };
}

export type ModelAccess = "edit" | "read";

export interface ModelChangeOptions {
  /**
   * Everyone on the Project (owners, co-owners, collaborators). When given,
   * assignees and member waits must name one of them.
   */
  readonly memberIds?: readonly string[];
}

/**
 * Applies changes in order. Owners and co-owners may make any change;
 * collaborators may propose moves and mark a move assigned to them blocked.
 * Rules hold after every change, so a batch can never pass through an invalid
 * model.
 */
export function applyModelChanges(
  model: ProjectModel,
  changes: readonly ModelChange[],
  actorId: string,
  access: ModelAccess,
  now: Date,
  options: ModelChangeOptions = {},
): ProjectModel {
  const at = now.toISOString();
  let next: ProjectModel = { ...model };
  for (const change of changes) {
    if (access === "read" && !collaboratorMayApply(next, change, actorId)) {
      throw new ModelRuleBroken(
        "Collaborators can only propose next moves or update moves assigned to them",
      );
    }
    assertNamesMembers(change, options.memberIds);
    next = applyOne(next, change, actorId, at);
    assertModelRules(next);
  }
  return {
    ...next,
    revision: model.revision + 1,
    updatedAt: at,
    updatedBy: actorId,
  };
}

function collaboratorMayApply(
  model: ProjectModel,
  change: ModelChange,
  actorId: string,
): boolean {
  if (change.kind === "proposeMove") {
    return true;
  }
  if (change.kind === "setMoveBlocked") {
    const move = model.moves.find((item) => item.id === change.moveId);
    return move?.assigneeId === actorId;
  }
  return false;
}

function assertNamesMembers(
  change: ModelChange,
  memberIds: readonly string[] | undefined,
): void {
  if (!memberIds) {
    return;
  }
  const named =
    change.kind === "assignMove"
      ? change.assigneeId
      : change.kind === "setMoveBlocked" &&
          change.waitingOn &&
          "builderId" in change.waitingOn
        ? change.waitingOn.builderId
        : null;
  if (named !== null && !memberIds.includes(named)) {
    throw new ModelRuleBroken("Name someone who is on this Project");
  }
}

function openMove(model: ProjectModel, moveId: string): NextMove {
  const move = model.moves.find((item) => item.id === moveId);
  if (!move) {
    throw new ModelRuleBroken(`No move ${moveId}`);
  }
  if (move.status !== "open" && move.status !== "tasked") {
    throw new ModelRuleBroken("Only an open next move can change");
  }
  return move;
}

function applyOne(
  model: ProjectModel,
  change: ModelChange,
  actorId: string,
  at: string,
): ProjectModel {
  switch (change.kind) {
    case "setGoal": {
      const existing = model.goals.find((goal) => goal.id === change.goal.id);
      const goal: ProjectGoal = {
        id: change.goal.id,
        title: change.goal.title,
        unit: change.goal.unit,
        target: change.goal.target,
        targetDate: change.goal.targetDate,
        current: change.goal.current ?? existing?.current ?? null,
        observedAt:
          change.goal.current === undefined || change.goal.current === null
            ? (existing?.observedAt ?? null)
            : at,
        observedBy:
          change.goal.current === undefined || change.goal.current === null
            ? (existing?.observedBy ?? null)
            : "owner",
      };
      return { ...model, goals: upsert(model.goals, goal) };
    }
    case "observeGoal": {
      const goal = model.goals.find((item) => item.id === change.goalId);
      if (!goal) {
        throw new ModelRuleBroken(`No goal ${change.goalId}`);
      }
      return {
        ...model,
        goals: upsert(model.goals, {
          ...goal,
          current: change.value,
          observedAt: change.observedAt ?? at,
          observedBy: change.observedBy,
        }),
      };
    }
    case "removeGoal": {
      const usedBy = openMoves(model).filter((move) =>
        move.goalIds.includes(change.goalId),
      );
      if (usedBy.length > 0) {
        throw new ModelRuleBroken(
          "Close or retarget the open next moves for this goal first",
        );
      }
      return {
        ...model,
        goals: model.goals.filter((goal) => goal.id !== change.goalId),
        parts: model.parts.map((part) => ({
          ...part,
          goalIds: part.goalIds.filter((id) => id !== change.goalId),
        })),
      };
    }
    case "setPart":
      return { ...model, parts: upsert(model.parts, change.part) };
    case "removePart":
      return {
        ...model,
        parts: model.parts.filter((part) => part.id !== change.partId),
      };
    case "proposeMove": {
      if (model.moves.some((move) => move.id === change.move.id)) {
        throw new ModelRuleBroken(`Move ${change.move.id} already exists`);
      }
      const move: NextMove = {
        id: change.move.id,
        text: change.move.text,
        why: change.move.why ?? null,
        goalIds: change.move.goalIds,
        proposedBy: actorId,
        proposedVia: change.move.proposedVia ?? null,
        status: "open",
        createdAt: at,
        closedAt: null,
        assigneeId: null,
        blockedOn: null,
        waitingOn: null,
      };
      return { ...model, moves: pruneClosed([...model.moves, move]) };
    }
    case "closeMove": {
      const move = model.moves.find((item) => item.id === change.moveId);
      if (!move) {
        throw new ModelRuleBroken(`No move ${change.moveId}`);
      }
      return {
        ...model,
        moves: upsert(model.moves, {
          ...move,
          status: change.outcome,
          closedAt: at,
        }),
      };
    }
    case "setAmbition":
      return { ...model, ambition: change.text };
    case "assignMove": {
      const move = openMove(model, change.moveId);
      return {
        ...model,
        moves: upsert(model.moves, { ...move, assigneeId: change.assigneeId }),
      };
    }
    case "setMoveBlocked": {
      const move = openMove(model, change.moveId);
      return {
        ...model,
        moves: upsert(model.moves, {
          ...move,
          blockedOn: change.blockedOn,
          waitingOn: change.waitingOn,
        }),
      };
    }
  }
}

/** Marks a move as handed to an agent; used by agent delegation. */
export function markMoveTasked(
  model: ProjectModel,
  moveId: string,
): ProjectModel {
  return {
    ...model,
    moves: model.moves.map((move) =>
      move.id === moveId && move.status === "open"
        ? { ...move, status: "tasked" }
        : move,
    ),
  };
}

export function assertModelRules(model: ProjectModel): void {
  if (model.goals.length > MAX_GOALS) {
    throw new ModelRuleBroken(`A Project has at most ${MAX_GOALS} goals`);
  }
  if (model.parts.length > MAX_PARTS) {
    throw new ModelRuleBroken(`A Project has at most ${MAX_PARTS} parts`);
  }
  const goalIds = new Set(model.goals.map((goal) => goal.id));
  for (const part of model.parts) {
    if (
      part.progress !== null &&
      part.progress < 100 &&
      part.gaps.length === 0
    ) {
      throw new ModelRuleBroken(
        `Part "${part.name}" has a progress read but no gaps behind it`,
      );
    }
    for (const id of part.goalIds) {
      if (!goalIds.has(id)) {
        throw new ModelRuleBroken(
          `Part "${part.name}" names unknown goal ${id}`,
        );
      }
    }
  }
  const open = openMoves(model);
  if (open.length > MAX_OPEN_MOVES) {
    throw new ModelRuleBroken(`At most ${MAX_OPEN_MOVES} open next moves`);
  }
  for (const move of open) {
    for (const id of move.goalIds) {
      if (!goalIds.has(id)) {
        throw new ModelRuleBroken(
          `Move "${move.text}" names unknown goal ${id}`,
        );
      }
    }
  }
}

export function openMoves(model: ProjectModel): NextMove[] {
  return model.moves.filter(
    (move) => move.status === "open" || move.status === "tasked",
  );
}

/** Open moves first, ranked by how far their goals are from target, then age. */
export function rankMoves(model: ProjectModel): NextMove[] {
  const distance = new Map(
    model.goals.map((goal) => [goal.id, goalDistance(goal)]),
  );
  const score = (move: NextMove) =>
    Math.max(...move.goalIds.map((id) => distance.get(id) ?? 0));
  return openMoves(model)
    .map((move, index) => ({ move, index }))
    .sort(
      (a, b) =>
        Number(a.move.status === "tasked") -
          Number(b.move.status === "tasked") ||
        score(b.move) - score(a.move) ||
        a.index - b.index,
    )
    .map(({ move }) => move);
}

/** 0 at or past target, 1 when nothing is known or nothing is done. */
export function goalDistance(goal: ProjectGoal): number {
  if (goal.current === null || goal.target === 0) {
    return 1;
  }
  return Math.min(1, Math.max(0, 1 - goal.current / goal.target));
}

function upsert<T extends { readonly id: string }>(
  items: readonly T[],
  item: T,
): T[] {
  const index = items.findIndex((existing) => existing.id === item.id);
  if (index === -1) {
    return [...items, item];
  }
  return items.map((existing, position) =>
    position === index ? item : existing,
  );
}

/** Keep the 20 most recent closed moves so the document stays small. */
function pruneClosed(moves: NextMove[]): NextMove[] {
  const closed = moves
    .filter((move) => move.status === "done" || move.status === "dropped")
    .sort((a, b) => (b.closedAt ?? "").localeCompare(a.closedAt ?? ""));
  const keep = new Set(closed.slice(0, 20).map((move) => move.id));
  return moves.filter(
    (move) =>
      move.status === "open" || move.status === "tasked" || keep.has(move.id),
  );
}

// ── Presence ──────────────────────────────────────────────────────────────

export function livePresence(
  sessions: readonly PresenceSession[],
  now: Date,
): PresenceSession[] {
  const cutoff = now.getTime() - PRESENCE_TTL_MS;
  return sessions.filter((session) => Date.parse(session.reportedAt) >= cutoff);
}

/** Two sessions overlap when one's path is the other's, or contains it. */
export function detectOverlaps(
  sessions: readonly PresenceSession[],
): PresenceOverlap[] {
  const overlaps: PresenceOverlap[] = [];
  for (const [i, a] of sessions.entries()) {
    for (const b of sessions.slice(i + 1)) {
      const shared = firstSharedPath(a.paths, b.paths);
      if (shared) {
        overlaps.push({ sessionIds: [a.sessionId, b.sessionId], path: shared });
      }
    }
  }
  return overlaps;
}

function normalizePath(path: string): string {
  return path.replace(/^\.\//u, "").replace(/\/+$/u, "");
}

function firstSharedPath(
  left: readonly string[],
  right: readonly string[],
): string | null {
  for (const rawA of left) {
    const a = normalizePath(rawA);
    for (const rawB of right) {
      const b = normalizePath(rawB);
      if (a === b || b.startsWith(`${a}/`)) {
        return a;
      }
      if (a.startsWith(`${b}/`)) {
        return b;
      }
    }
  }
  return null;
}

export function presenceView(
  sessions: readonly PresenceSession[],
  now: Date,
): PresenceView {
  const live = livePresence(sessions, now).sort((a, b) =>
    b.reportedAt.localeCompare(a.reportedAt),
  );
  return { sessions: live, overlaps: detectOverlaps(live) };
}

// ── Brief ────────────────────────────────────────────────────────────────

export const DEFAULT_BRIEF_CHARS = 7_000;

export interface BriefTask {
  readonly moveId: string;
  readonly status: string;
  readonly runner: string;
  readonly connectionOwnerName: string;
  readonly waitingOnViewer: boolean;
}

export interface BriefInput {
  readonly title: string;
  readonly ownerNames: readonly string[];
  readonly model: ProjectModel;
  readonly presence: PresenceView;
  readonly tasks: readonly BriefTask[];
  readonly viewerSessionId: string | null;
  readonly names: ReadonlyMap<string, string>;
  readonly now: Date;
}

/**
 * Renders the session-start brief. Sections are added in priority order and
 * whole sections are dropped from the bottom when the budget runs out, so the
 * brief never cuts a line in half.
 */
export function renderBrief(
  input: BriefInput,
  budgetChars = DEFAULT_BRIEF_CHARS,
): string {
  const { model } = input;
  const sections: string[][] = [];
  sections.push([
    `# Buffalo Projects · ${input.title}`,
    `Owners: ${input.ownerNames.join(", ") || "unknown"}. This is the Project's live model. Push toward its goals.`,
  ]);
  if (model.ambition) {
    sections.push(["", "## What this could become", model.ambition]);
  }
  sections.push(goalLines(model, input.now));
  if (model.parts.length > 0) {
    sections.push([
      "",
      "## Parts (rough % · top gap)",
      ...model.parts.map((part) => {
        const pct =
          part.progress === null ? "  ?" : `${part.progress}%`.padStart(4);
        const gap = part.gaps[0] ? ` · ${part.gaps[0]}` : "";
        return `- ${part.name}: ${pct}${gap}`;
      }),
    ]);
  }
  sections.push(moveLines(model, input.tasks, input.names));
  const stuck = rankMoves(model).filter(
    (move) => move.blockedOn !== null || move.waitingOn !== null,
  );
  if (stuck.length > 0) {
    sections.push([
      "",
      "## Blocked / waiting on",
      ...stuck.map((move) => {
        const parts = [
          move.waitingOn
            ? `waiting on ${waitingOnName(move.waitingOn, input.names)}`
            : null,
          move.blockedOn ? `blocked: ${move.blockedOn}` : null,
        ].filter(Boolean);
        return `- ${move.text} — ${parts.join("; ")} [${move.id}]`;
      }),
    ]);
  }
  const others = input.presence.sessions.filter(
    (session) => session.sessionId !== input.viewerSessionId,
  );
  if (others.length > 0 || input.presence.overlaps.length > 0) {
    sections.push([
      "",
      "## Other agents on this Project now",
      ...others.map(
        (session) =>
          `- ${input.names.get(session.builderId) ?? "Someone"}'s ${session.agent}: ${session.summary}${
            session.paths.length
              ? ` (${session.paths.slice(0, 3).join(", ")})`
              : ""
          }`,
      ),
      ...input.presence.overlaps
        .filter((overlap) =>
          overlap.sessionIds.includes(input.viewerSessionId ?? ""),
        )
        .map(
          (overlap) =>
            `- Overlap: another agent is also in ${overlap.path}. Coordinate before editing it.`,
        ),
    ]);
  }
  const waiting = input.tasks.filter((task) => task.waitingOnViewer);
  if (waiting.length > 0) {
    sections.push([
      "",
      "## Waiting on you",
      ...waiting.map((task) => {
        const move = model.moves.find((item) => item.id === task.moveId);
        return `- ${task.status === "proposed" ? "Start" : "Review"}: ${move?.text ?? task.moveId}`;
      }),
    ]);
  }
  sections.push([
    "",
    "## Rules",
    "Act toward the goals without waiting to be asked. Ask an owner before money, sending or publishing anything, production data, or anything irreversible.",
    "Record changes with `buffalo goal observe`, `buffalo move add|done`, or the buffalo MCP tools. More: `buffalo brief --json`.",
  ]);

  const rules = (sections.pop() ?? []).join("\n");
  const out: string[] = [];
  let used = rules.length + 1;
  for (const section of sections) {
    const block = section.join("\n");
    const cost = block.length + 1;
    if (used + cost > budgetChars) {
      continue;
    }
    out.push(block);
    used += cost;
  }
  return [...out, rules].join("\n");
}

function goalLines(model: ProjectModel, now: Date): string[] {
  if (model.goals.length === 0 && model.parts.length === 0) {
    return [
      "",
      "## Set up this Project's model first",
      "This Project has no model yet. Before other work, build it with the owner, from this repository and nothing invented:",
      "1. Read the README, the main entry points, recent commits and open TODOs. Propose 3 to 8 parts (product, data, infrastructure, distribution, revenue, people…). For each, state what exists with evidence and list the real gaps. Give a % only when the gaps behind it are listed.",
      "2. Ask the owner for 1 to 3 goals: the number that matters (revenue, users, people, shipments), its real current value, the target and the date. Never guess a number.",
      "3. Propose the next moves that would move those numbers most, each tied to a goal.",
      "Record them with the buffalo MCP tool `project_model_change` or `buffalo part set`, `buffalo goal set`, `buffalo move add`.",
    ];
  }
  if (model.goals.length === 0) {
    return [
      "",
      "## Goals",
      "No goals yet. Ask the owner for 1 to 3 with a real current number, a target and a date (`buffalo goal set`). Never guess a number.",
    ];
  }
  return [
    "",
    "## Goals",
    ...model.goals.map((goal, index) => {
      const current = goal.current === null ? "?" : formatNumber(goal.current);
      const due = goal.targetDate
        ? ` by ${goal.targetDate}${daysLeft(goal.targetDate, now)}`
        : "";
      const seen = goal.observedAt
        ? ` (as of ${goal.observedAt.slice(0, 10)})`
        : " (not observed yet)";
      return `${index + 1}. ${goal.title}: ${current} → ${formatNumber(goal.target)} ${goal.unit}${due}${seen} [${goal.id}]`;
    }),
  ];
}

/** A member wait renders by first name; an outside party by its label. */
export function waitingOnName(
  waitingOn: NonNullable<NextMove["waitingOn"]>,
  names: ReadonlyMap<string, string>,
): string {
  return "label" in waitingOn
    ? waitingOn.label
    : (names.get(waitingOn.builderId) ?? "a Project member");
}

function moveLines(
  model: ProjectModel,
  tasks: readonly BriefTask[],
  names: ReadonlyMap<string, string>,
): string[] {
  const ranked = rankMoves(model).slice(0, 5);
  if (ranked.length === 0) {
    return [
      "",
      "## Next moves",
      "None open. Propose the move that moves a goal's number most.",
    ];
  }
  const goalIndex = new Map(
    model.goals.map((goal, index) => [goal.id, index + 1]),
  );
  return [
    "",
    "## Next moves",
    ...ranked.map((move, index) => {
      const goals = move.goalIds.map((id) => goalIndex.get(id) ?? id).join("·");
      const task = tasks.find((item) => item.moveId === move.id);
      const handed = task
        ? ` — with ${task.connectionOwnerName}'s ${task.runner} (${task.status})`
        : "";
      const assignee = move.assigneeId
        ? ` · ${names.get(move.assigneeId) ?? "a member"} has it`
        : "";
      return `${index + 1}. ${move.text} → goal ${goals}${assignee}${handed} [${move.id}]`;
    }),
  ];
}

function formatNumber(value: number): string {
  return Number.isInteger(value)
    ? value.toLocaleString("en-US")
    : value.toFixed(1);
}

/** Calendar days in Buffalo, so "Oct 13" is 8 days from any time on Oct 5. */
function daysLeft(day: string, now: Date): string {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const days =
    (Date.parse(`${day}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) /
    86_400_000;
  if (!Number.isFinite(days)) {
    return "";
  }
  return days >= 0 ? ` (${days} days left)` : ` (${-days} days past)`;
}
