"use client";

import { useId, useState } from "react";

import type {
  ProjectAgentConnection,
  ProjectBriefView,
  TaskDecision,
} from "./api";
import { age, firstName, taskStatusLabel } from "./format";
import styles from "./ProjectGoals.module.css";

import type { AgentTask } from "@/agentDelegation/contracts";
import { Button } from "@/components/ui/Button";
import { RadioChoiceCard, RadioChoiceGroup } from "@/components/ui/ChoiceCard";
import { Textarea } from "@/components/ui/Textarea";
import { AlertTriangle, ArrowUpRight } from "@/icons";

type Names = ProjectBriefView["names"];

const RUNNER_LABEL: Readonly<Record<AgentTask["runner"], string>> = {
  "claude-routine": "Claude routine",
  "cursor-cloud": "Cursor cloud agent",
  fake: "Test runner",
};

// ── Hand to an agent ────────────────────────────────────────────────────

export interface HandOffChoice {
  readonly connection: ProjectAgentConnection;
  readonly repo: string;
  readonly note: string;
}

interface HandOffPickerProps {
  readonly moveText: string;
  readonly connections: readonly ProjectAgentConnection[] | null;
  readonly loadError: string | null;
  readonly names: Names;
  readonly sending: boolean;
  readonly error: string | null;
  readonly onSend: (choice: HandOffChoice) => void;
  readonly onClose: () => void;
}

/** The Project's agent connections; the connection's owner starts the run. */
export function HandOffPicker({
  moveText,
  connections,
  loadError,
  names,
  sending,
  error,
  onSend,
  onClose,
}: HandOffPickerProps) {
  const id = useId();
  const [connectionId, setConnectionId] = useState<string | null>(null);
  const [repo, setRepo] = useState("");
  const [note, setNote] = useState("");
  const chosen = connections?.find((item) => item.id === connectionId) ?? null;

  const choose = (connection: ProjectAgentConnection) => {
    setConnectionId(connection.id);
    setRepo(connection.repos[0] ?? "");
  };

  return (
    <div
      className={styles["picker"]}
      role="group"
      aria-label={`Hand “${moveText}” to an agent`}
    >
      {loadError ? (
        <p className={styles["formError"]} role="alert">
          {loadError}
        </p>
      ) : connections === null ? (
        <p className={styles["sideEmpty"]} role="status">
          Loading agent connections…
        </p>
      ) : connections.length === 0 ? (
        <p className={styles["sideEmpty"]}>
          No owner of this Project has connected an agent yet.
        </p>
      ) : (
        <div className={styles["field"]}>
          <span id={`${id}-agent`} className={styles["choiceLabel"]}>
            Which agent?
          </span>
          <RadioChoiceGroup
            aria-labelledby={`${id}-agent`}
            value={connectionId}
            onValueChange={(value) => {
              const connection = connections.find((item) => item.id === value);
              if (connection) {
                choose(connection);
              }
            }}
          >
            {connections.map((connection) => (
              <RadioChoiceCard
                key={connection.id}
                value={connection.id}
                title={connection.label}
                description={`${RUNNER_LABEL[connection.runner]} · ${firstName(names, connection.builderId)}’s`}
              />
            ))}
          </RadioChoiceGroup>
        </div>
      )}
      {chosen && chosen.repos.length > 1 ? (
        <div className={styles["field"]}>
          <span id={`${id}-repo`} className={styles["choiceLabel"]}>
            Repository
          </span>
          <RadioChoiceGroup
            aria-labelledby={`${id}-repo`}
            value={repo}
            onValueChange={(value) => {
              const next = chosen.repos.find((item) => item === value);
              if (next) {
                setRepo(next);
              }
            }}
          >
            {chosen.repos.map((item) => (
              <RadioChoiceCard key={item} value={item} title={item} />
            ))}
          </RadioChoiceGroup>
        </div>
      ) : null}
      {chosen ? (
        <div className={styles["field"]}>
          <label htmlFor={`${id}-note`}>Note for the agent (optional)</label>
          <Textarea
            id={`${id}-note`}
            rows={2}
            maxLength={1000}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>
      ) : null}
      {error ? (
        <p className={styles["formError"]} role="alert">
          {error}
        </p>
      ) : null}
      <div className={styles["formActions"]}>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={onClose}
          disabled={sending}
        >
          Cancel
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={!chosen || !repo || sending}
          status={sending ? "pending" : undefined}
          onClick={() => {
            if (chosen && repo) {
              onSend({ connection: chosen, repo, note: note.trim() });
            }
          }}
        >
          {sending ? "Sending…" : "Send to agent"}
        </Button>
      </div>
    </div>
  );
}

// ── Agents now ──────────────────────────────────────────────────────────

interface AgentsNowProps {
  readonly presence: ProjectBriefView["presence"];
  readonly names: Names;
  readonly ownerIds: readonly string[];
  readonly now: Date;
}

export function AgentsNow({ presence, names, ownerIds, now }: AgentsNowProps) {
  const rank = (builderId: string) => {
    const index = ownerIds.indexOf(builderId);
    return index === -1 ? ownerIds.length : index;
  };
  const sessions = [...presence.sessions].sort(
    (a, b) =>
      rank(a.builderId) - rank(b.builderId) ||
      b.reportedAt.localeCompare(a.reportedAt),
  );
  const who = (sessionId: string) => {
    const session = presence.sessions.find(
      (item) => item.sessionId === sessionId,
    );
    return session
      ? `${firstName(names, session.builderId)}’s ${session.agent}`
      : "An agent";
  };
  return (
    <section
      className={styles["sideSection"]}
      aria-labelledby="agents-now-heading"
    >
      <div className={styles["heading"]}>
        <h2 id="agents-now-heading">Agents now</h2>
        <span>{sessions.length}</span>
      </div>
      {sessions.length === 0 ? (
        <p className={styles["sideEmpty"]}>
          No agent has reported work on this Project in the last 30 minutes.
        </p>
      ) : (
        <ul className={styles["sideList"]}>
          {sessions.map((session) => (
            <li key={session.sessionId} className={styles["sideItem"]}>
              <div>
                <span>
                  <strong>{firstName(names, session.builderId)}</strong> ·{" "}
                  {session.agent}
                </span>
                <span className={styles["muted"]}>
                  {age(session.reportedAt, now)}
                </span>
              </div>
              <span>{session.summary}</span>
            </li>
          ))}
        </ul>
      )}
      {presence.overlaps.length > 0 ? (
        <div className={styles["overlap"]} role="alert">
          <strong>
            <AlertTriangle size={16} aria-hidden />
            Agents are working in the same files
          </strong>
          <ul className={styles["sideList"]}>
            {presence.overlaps.map((overlap) => (
              <li key={`${overlap.sessionIds.join(":")}:${overlap.path}`}>
                {who(overlap.sessionIds[0])} and {who(overlap.sessionIds[1])}{" "}
                both touch <code>{overlap.path}</code>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

// ── Prompts waiting ─────────────────────────────────────────────────────

interface TaskLinksProps {
  readonly task: AgentTask;
}

function TaskLinks({ task }: TaskLinksProps) {
  if (!task.artifactUrl && !task.externalUrl) {
    return null;
  }
  return (
    <div className={styles["links"]}>
      {task.artifactUrl ? (
        <a href={task.artifactUrl} target="_blank" rel="noopener noreferrer">
          View result
          <ArrowUpRight size={14} aria-hidden />
        </a>
      ) : null}
      {task.externalUrl ? (
        <a href={task.externalUrl} target="_blank" rel="noopener noreferrer">
          Open run
          <ArrowUpRight size={14} aria-hidden />
        </a>
      ) : null}
    </div>
  );
}

interface PromptsWaitingProps {
  readonly tasks: readonly AgentTask[];
  readonly names: Names;
  readonly busyTaskId: string | null;
  readonly onDecide: (task: AgentTask, decision: TaskDecision) => void;
}

export function PromptsWaiting({
  tasks,
  names,
  busyTaskId,
  onDecide,
}: PromptsWaitingProps) {
  return (
    <section
      className={styles["sideSection"]}
      aria-labelledby="prompts-waiting-heading"
    >
      <div className={styles["heading"]}>
        <h2 id="prompts-waiting-heading">Prompts waiting</h2>
        <span>{tasks.length}</span>
      </div>
      {tasks.length === 0 ? (
        <p className={styles["sideEmpty"]}>
          Nothing is waiting on your agents.
        </p>
      ) : (
        <ul className={styles["sideList"]}>
          {tasks.map((task) => {
            const busy = busyTaskId === task.id;
            return (
              <li key={task.id} className={styles["sideItem"]}>
                <div>
                  <strong>{task.moveText}</strong>
                  <span className={styles["statusTag"]}>
                    {taskStatusLabel(task.status)}
                  </span>
                </div>
                <span className={styles["muted"]}>
                  {firstName(names, task.requestedBy)} asked ·{" "}
                  {RUNNER_LABEL[task.runner]} · {task.repo}
                </span>
                {task.summary ? <span>{task.summary}</span> : null}
                <TaskLinks task={task} />
                <div className={styles["sideActions"]}>
                  {task.status === "proposed" ? (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        disabled={busy}
                        aria-label={`Start “${task.moveText}”`}
                        onClick={() => onDecide(task, "start")}
                      >
                        Start
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={busy}
                        aria-label={`Cancel “${task.moveText}”`}
                        onClick={() => onDecide(task, "cancel")}
                      >
                        Cancel
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        disabled={busy}
                        aria-label={`Accept “${task.moveText}”`}
                        onClick={() => onDecide(task, "accept")}
                      >
                        Accept
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={busy}
                        aria-label={`Reject “${task.moveText}”`}
                        onClick={() => onDecide(task, "reject")}
                      >
                        Reject
                      </Button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

// ── History ─────────────────────────────────────────────────────────────

interface TaskHistoryProps {
  readonly tasks: readonly AgentTask[];
  readonly names: Names;
  readonly now: Date;
}

export function TaskHistory({ tasks, names, now }: TaskHistoryProps) {
  return (
    <section
      className={styles["sideSection"]}
      aria-labelledby="agent-tasks-heading"
    >
      <div className={styles["heading"]}>
        <h2 id="agent-tasks-heading">Agent tasks</h2>
        <span>{tasks.length}</span>
      </div>
      {tasks.length === 0 ? (
        <p className={styles["sideEmpty"]}>
          No move has been handed to an agent yet.
        </p>
      ) : (
        <ul className={styles["sideList"]}>
          {tasks.map((task) => (
            <li key={task.id} className={styles["sideItem"]}>
              <div>
                <span>{task.moveText}</span>
                <span className={styles["statusTag"]}>
                  {taskStatusLabel(task.status)}
                </span>
              </div>
              <span className={styles["muted"]}>
                {firstName(names, task.connectionOwnerId)}’s{" "}
                {RUNNER_LABEL[task.runner]} · {age(task.updatedAt, now)}
              </span>
              <TaskLinks task={task} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
