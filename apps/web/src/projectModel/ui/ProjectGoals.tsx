"use client";

import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";

import {
  AgentsNow,
  HandOffPicker,
  PromptsWaiting,
  TaskHistory,
  type HandOffChoice,
} from "./AgentPanels";
import {
  changeProjectModel,
  decideAgentTask,
  readProjectConnections,
  requestAgentTask,
  type ProjectAgentConnection,
  type ProjectBriefView,
  type TaskDecision,
} from "./api";
import {
  daysLeftLabel,
  firstName,
  formatDay,
  formatInstant,
  formatNumber,
  goalPercent,
  taskStatusLabel,
} from "./format";
import {
  GoalEditor,
  MoveComposer,
  ObserveForm,
  PartEditor,
  type ApplyChanges,
} from "./ModelForms";
import styles from "./ProjectGoals.module.css";
import type { ProjectBriefController } from "./useProjectBrief";

import type { AgentTask } from "@/agentDelegation/contracts";
import { Button } from "@/components/ui/Button";
import { Tag } from "@/components/ui/Chip";
import { Skeleton } from "@/components/ui/Skeleton";
import { Plus, Users } from "@/icons";
import {
  MAX_GOALS,
  MAX_PARTS,
  type NextMove,
  type ProjectGoal,
  type ProjectPart,
} from "@/projectModel/contracts";
import { rankMoves } from "@/projectModel/core";

type Editing =
  | { readonly kind: "goal"; readonly goal: ProjectGoal | null }
  | { readonly kind: "observe"; readonly goal: ProjectGoal }
  | { readonly kind: "part"; readonly part: ProjectPart | null }
  | { readonly kind: "move" };

const CONFLICT_MESSAGE =
  "Someone else changed this Project while you were editing. The latest version is loaded — check it and try again.";

function isOpenTask(task: AgentTask): boolean {
  return (
    task.status === "proposed" ||
    task.status === "started" ||
    task.status === "returned"
  );
}

interface GoalChipsProps {
  readonly goalIds: readonly string[];
  readonly goals: readonly ProjectGoal[];
}

function GoalChips({ goalIds, goals }: GoalChipsProps) {
  const chips = goals.flatMap((goal, index) =>
    goalIds.includes(goal.id)
      ? [
          <Tag key={goal.id} size="sm" title={goal.title}>
            G{index + 1}
          </Tag>,
        ]
      : [],
  );
  return chips.length > 0 ? (
    <span className={styles["chips"]}>{chips}</span>
  ) : null;
}

interface GoalCardProps {
  readonly goal: ProjectGoal;
  readonly index: number;
  readonly canEdit: boolean;
  readonly now: Date;
  readonly onObserve: () => void;
  readonly onEdit: () => void;
}

function GoalCard({
  goal,
  index,
  canEdit,
  now,
  onObserve,
  onEdit,
}: GoalCardProps) {
  const percent = goalPercent(goal);
  const headingId = `goal-${goal.id}-title`;
  return (
    <article className={styles["card"]} aria-labelledby={headingId}>
      <p className={styles["label"]}>
        Goal {index + 1} · {percent}% of target
      </p>
      <h3 id={headingId}>{goal.title}</h3>
      <p className={styles["number"]}>
        <strong>
          {goal.current === null ? "—" : formatNumber(goal.current)}
        </strong>
        <span>{goal.unit}</span>
      </p>
      <p className={styles["target"]}>
        → {formatNumber(goal.target)} {goal.unit}
        {goal.targetDate ? ` by ${formatDay(goal.targetDate, now)}` : ""}
      </p>
      <progress
        className={styles["bar"]}
        max={100}
        value={percent}
        aria-label={`Goal ${index + 1} progress`}
      />
      <p className={styles["evidence"]}>
        {goal.observedAt
          ? `as of ${formatInstant(goal.observedAt, now)}${goal.observedBy === "observation" ? " · observed" : ""}`
          : "No number recorded yet"}
        {goal.targetDate ? ` · ${daysLeftLabel(goal.targetDate, now)}` : ""}
      </p>
      {canEdit ? (
        <div className={styles["cardActions"]}>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            aria-label={`Update number for ${goal.title}`}
            onClick={onObserve}
          >
            Update number
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-label={`Edit goal ${goal.title}`}
            onClick={onEdit}
          >
            Edit
          </Button>
        </div>
      ) : null}
    </article>
  );
}

interface PartsTableProps {
  readonly parts: readonly ProjectPart[];
  readonly goals: readonly ProjectGoal[];
  readonly canEdit: boolean;
  readonly onEdit: (part: ProjectPart) => void;
}

function PartsTable({ parts, goals, canEdit, onEdit }: PartsTableProps) {
  return (
    <div className={styles["tableScroll"]}>
      <table className={styles["table"]}>
        <thead>
          <tr>
            <th scope="col">Part</th>
            <th scope="col">Progress</th>
            <th scope="col">Gaps</th>
            <th scope="col">Serves</th>
            {canEdit ? (
              <th scope="col">
                <span className="sr-only">Actions</span>
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {parts.map((part) => (
            <tr key={part.id}>
              <td>
                <div className={styles["partName"]}>
                  <strong>{part.name}</strong>
                  {part.state ? <span>{part.state}</span> : null}
                </div>
              </td>
              <td>
                {part.progress === null ? (
                  <span className={styles["muted"]}>—</span>
                ) : (
                  <div className={styles["partProgress"]}>
                    <span>~{part.progress}%</span>
                    <progress
                      className={styles["bar"]}
                      max={100}
                      value={part.progress}
                      aria-label={`${part.name} progress`}
                    />
                  </div>
                )}
              </td>
              <td>
                {part.gaps.length === 0 ? (
                  <span className={styles["muted"]}>None named</span>
                ) : (
                  <ul className={styles["gaps"]}>
                    {part.gaps.map((gap) => (
                      <li key={gap}>{gap}</li>
                    ))}
                  </ul>
                )}
              </td>
              <td>
                <GoalChips goalIds={part.goalIds} goals={goals} />
              </td>
              {canEdit ? (
                <td>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-label={`Edit part ${part.name}`}
                    onClick={() => onEdit(part)}
                  >
                    Edit
                  </Button>
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface ProjectGoalsProps {
  readonly controller: ProjectBriefController;
  readonly viewerId: string;
  /** Injected for tests; the view otherwise reads the clock at render. */
  readonly now?: Date;
}

/**
 * The Goals view: 1–3 numbers the owners chose, the parts behind them, and the
 * ranked next moves the owners and their agents push toward those numbers.
 */
export function ProjectGoals({ controller, viewerId, now }: ProjectGoalsProps) {
  const { status, brief, error, reload } = controller;
  if (status === "disabled") {
    return null;
  }
  if (!brief) {
    return status === "error" ? (
      <div className={styles["status"]} role="alert">
        <p>{error ?? "Could not load goals."}</p>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() => void reload()}
        >
          Retry
        </Button>
      </div>
    ) : (
      <div className={styles["status"]} role="status" aria-busy="true">
        <Skeleton variant="title" className="h-6 w-48" />
        <span>Loading goals…</span>
      </div>
    );
  }
  return (
    <GoalsBoard
      brief={brief}
      refreshError={status === "error" ? error : null}
      reload={reload}
      viewerId={viewerId}
      now={now ?? new Date()}
    />
  );
}

interface GoalsBoardProps {
  readonly brief: ProjectBriefView;
  readonly refreshError: string | null;
  readonly reload: () => Promise<void>;
  readonly viewerId: string;
  readonly now: Date;
}

function GoalsBoard({
  brief,
  refreshError,
  reload,
  viewerId,
  now,
}: GoalsBoardProps) {
  const { context, model, presence, tasks, names } = brief;
  const project = context.reference;
  const canEdit = context.access === "edit";

  const [editing, setEditing] = useState<Editing | null>(null);
  const [handOffMoveId, setHandOffMoveId] = useState<string | null>(null);
  const [connections, setConnections] = useState<
    ProjectAgentConnection[] | null
  >(null);
  const [connectionsError, setConnectionsError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [handOffError, setHandOffError] = useState<string | null>(null);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [closingMoveId, setClosingMoveId] = useState<string | null>(null);

  const ranked = useMemo(() => rankMoves(model), [model]);
  const waiting = useMemo(
    () =>
      tasks.filter(
        (task) =>
          task.connectionOwnerId === viewerId &&
          (task.status === "proposed" || task.status === "returned"),
      ),
    [tasks, viewerId],
  );
  const history = useMemo(() => {
    const waitingIds = new Set(waiting.map((task) => task.id));
    return tasks
      .filter((task) => !waitingIds.has(task.id))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 12);
  }, [tasks, waiting]);

  const conflict = useCallback(async () => {
    toast.error(CONFLICT_MESSAGE);
    await reload();
    return CONFLICT_MESSAGE;
  }, [reload]);

  const apply: ApplyChanges = useCallback(
    async (changes) => {
      const result = await changeProjectModel(project, model.revision, changes);
      if (result.ok) {
        await reload();
        return null;
      }
      if (result.status === 409) {
        return conflict();
      }
      return result.message;
    },
    [conflict, model.revision, project, reload],
  );

  const openHandOff = useCallback(
    async (moveId: string) => {
      setHandOffMoveId(moveId);
      setHandOffError(null);
      if (connections !== null) {
        return;
      }
      setConnectionsError(null);
      const result = await readProjectConnections(project);
      if (result.ok) {
        setConnections(result.value);
      } else {
        setConnectionsError(result.message);
      }
    },
    [connections, project],
  );

  const sendHandOff = useCallback(
    async (move: NextMove, choice: HandOffChoice) => {
      setSending(true);
      setHandOffError(null);
      const result = await requestAgentTask({
        project,
        moveId: move.id,
        connectionOwnerId: choice.connection.builderId,
        connectionId: choice.connection.id,
        repo: choice.repo,
        note: choice.note || null,
      });
      setSending(false);
      if (!result.ok) {
        if (result.status === 409) {
          await conflict();
        }
        setHandOffError(result.message);
        return;
      }
      setHandOffMoveId(null);
      toast.success(
        result.value.status === "started"
          ? "Your agent is on it"
          : `Sent — waiting for ${firstName(names, result.value.connectionOwnerId)} to start it`,
      );
      await reload();
    },
    [conflict, names, project, reload],
  );

  const decide = useCallback(
    async (task: AgentTask, decision: TaskDecision) => {
      setBusyTaskId(task.id);
      const result = await decideAgentTask(project, task, decision);
      setBusyTaskId(null);
      if (!result.ok) {
        if (result.status === 409) {
          await conflict();
          return;
        }
        toast.error(result.message);
        return;
      }
      await reload();
    },
    [conflict, project, reload],
  );

  const closeMove = useCallback(
    async (move: NextMove, outcome: "done" | "dropped") => {
      setClosingMoveId(move.id);
      const message = await apply([
        { kind: "closeMove", moveId: move.id, outcome },
      ]);
      setClosingMoveId(null);
      if (message && message !== CONFLICT_MESSAGE) {
        toast.error(message);
      }
    },
    [apply],
  );

  const closeEditor = () => setEditing(null);
  const ownerNames = context.ownerIds.map((id) => firstName(names, id));

  return (
    <div className={styles["goals"]}>
      <div className={styles["intro"]}>
        <p>
          {model.ambition ??
            "Owners and their agents push these numbers together."}
        </p>
        <span className={styles["owners"]}>
          <Users size={14} aria-hidden />
          {ownerNames.join(", ")}
        </span>
      </div>

      {refreshError ? (
        <div className={styles["refreshError"]} role="alert">
          <span>{refreshError}</span>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => void reload()}
          >
            Retry
          </Button>
        </div>
      ) : null}

      <div className={styles["layout"]}>
        <div className={styles["main"]}>
          <section aria-labelledby="goals-heading">
            <div className={styles["heading"]}>
              <h2 id="goals-heading">Goals</h2>
              <span>
                {model.goals.length} of {MAX_GOALS}
              </span>
            </div>
            {model.goals.length === 0 && !canEdit ? (
              <p className={styles["empty"]}>
                No goals yet. A Project owner adds 1 to 3 with a real number.
              </p>
            ) : (
              <div className={styles["goalRow"]}>
                {model.goals.map((goal, index) => (
                  <GoalCard
                    key={goal.id}
                    goal={goal}
                    index={index}
                    canEdit={canEdit}
                    now={now}
                    onObserve={() => setEditing({ kind: "observe", goal })}
                    onEdit={() => setEditing({ kind: "goal", goal })}
                  />
                ))}
                {canEdit && model.goals.length < MAX_GOALS ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="content"
                    className={styles["addTile"]}
                    onClick={() => setEditing({ kind: "goal", goal: null })}
                  >
                    <Plus size={20} aria-hidden />
                    Add a goal
                    {model.goals.length === 0 ? (
                      <span className={styles["muted"]}>
                        No goals yet — add 1 to 3 with a real number
                      </span>
                    ) : null}
                  </Button>
                ) : null}
              </div>
            )}
            {editing?.kind === "goal" ? (
              <div className={styles["cardActions"]}>
                <GoalEditor
                  goal={editing.goal}
                  apply={apply}
                  onClose={closeEditor}
                />
              </div>
            ) : null}
            {editing?.kind === "observe" ? (
              <div className={styles["cardActions"]}>
                <ObserveForm
                  goal={editing.goal}
                  apply={apply}
                  onClose={closeEditor}
                />
              </div>
            ) : null}
          </section>

          <section aria-labelledby="parts-heading">
            <div className={styles["heading"]}>
              <h2 id="parts-heading">Parts of the project</h2>
              <span className={styles["rule"]}>
                A % only appears beside the gaps behind it
              </span>
            </div>
            {model.parts.length === 0 ? (
              <p className={styles["empty"]}>
                No parts named yet. Name the areas of work and what is missing
                in each.
              </p>
            ) : (
              <PartsTable
                parts={model.parts}
                goals={model.goals}
                canEdit={canEdit}
                onEdit={(part) => setEditing({ kind: "part", part })}
              />
            )}
            {editing?.kind === "part" ? (
              <div className={styles["cardActions"]}>
                <PartEditor
                  part={editing.part}
                  goals={model.goals}
                  apply={apply}
                  onClose={closeEditor}
                />
              </div>
            ) : canEdit && model.parts.length < MAX_PARTS ? (
              <div className={styles["cardActions"]}>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setEditing({ kind: "part", part: null })}
                >
                  <Plus size={16} aria-hidden />
                  Add a part
                </Button>
              </div>
            ) : null}
          </section>

          <section aria-labelledby="moves-heading">
            <div className={styles["heading"]}>
              <h2 id="moves-heading">Next moves</h2>
              <span>Ranked by the goal furthest from target</span>
            </div>
            {ranked.length === 0 ? (
              <p className={styles["empty"]}>
                {model.goals.length === 0
                  ? "Add a goal first. Every move names the goal it serves."
                  : "No open moves. Propose the next thing that moves a goal."}
              </p>
            ) : (
              <ol className={styles["moves"]}>
                {ranked.map((move, index) => {
                  const task = tasks.find(
                    (item) => item.moveId === move.id && isOpenTask(item),
                  );
                  const closing = closingMoveId === move.id;
                  return (
                    <li key={move.id} className={styles["move"]}>
                      <span className={styles["rank"]} aria-hidden>
                        {index + 1}
                      </span>
                      <div className={styles["moveBody"]}>
                        <p>{move.text}</p>
                        {move.why ? (
                          <p className={styles["why"]}>{move.why}</p>
                        ) : null}
                        <div className={styles["moveMeta"]}>
                          <GoalChips
                            goalIds={move.goalIds}
                            goals={model.goals}
                          />
                          <span>
                            Proposed by {firstName(names, move.proposedBy)}
                            {move.proposedVia ? ` via ${move.proposedVia}` : ""}
                          </span>
                          {task ? (
                            <span>
                              With {firstName(names, task.connectionOwnerId)}’s
                              agent · {taskStatusLabel(task.status)}
                            </span>
                          ) : null}
                        </div>
                        <div className={styles["moveActions"]}>
                          {move.status === "open" && !task ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              aria-expanded={handOffMoveId === move.id}
                              onClick={() =>
                                handOffMoveId === move.id
                                  ? setHandOffMoveId(null)
                                  : void openHandOff(move.id)
                              }
                            >
                              Hand to an agent
                            </Button>
                          ) : null}
                          {canEdit ? (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                disabled={closing}
                                aria-label={`Mark “${move.text}” done`}
                                onClick={() => void closeMove(move, "done")}
                              >
                                Done
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                disabled={closing}
                                aria-label={`Drop “${move.text}”`}
                                onClick={() => void closeMove(move, "dropped")}
                              >
                                Drop
                              </Button>
                            </>
                          ) : null}
                        </div>
                        {handOffMoveId === move.id ? (
                          <HandOffPicker
                            moveText={move.text}
                            connections={connections}
                            loadError={connectionsError}
                            names={names}
                            sending={sending}
                            error={handOffError}
                            onSend={(choice) => void sendHandOff(move, choice)}
                            onClose={() => setHandOffMoveId(null)}
                          />
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
            {editing?.kind === "move" ? (
              <div className={styles["cardActions"]}>
                <MoveComposer
                  goals={model.goals}
                  apply={apply}
                  onClose={closeEditor}
                />
              </div>
            ) : model.goals.length > 0 ? (
              <div className={styles["cardActions"]}>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setEditing({ kind: "move" })}
                >
                  <Plus size={16} aria-hidden />
                  Propose a move
                </Button>
              </div>
            ) : null}
          </section>
        </div>

        <aside className={styles["side"]} aria-label="Agents on this Project">
          <AgentsNow
            presence={presence}
            names={names}
            ownerIds={context.ownerIds}
            now={now}
          />
          <PromptsWaiting
            tasks={waiting}
            names={names}
            busyTaskId={busyTaskId}
            onDecide={(task, decision) => void decide(task, decision)}
          />
          <TaskHistory tasks={history} names={names} now={now} />
        </aside>
      </div>
    </div>
  );
}
