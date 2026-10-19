"use client";

import { Link } from "next-view-transitions";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import { readProjectStatus, type StatusRead } from "./api";
import styles from "./ProjectStatus.module.css";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { NativeSelect } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import type { ModelChangeInput } from "@/projectModel/contracts";
import { changeProjectModel } from "@/projectModel/ui/api";
import { age } from "@/projectModel/ui/format";
import type {
  ProjectStatus as ProjectStatusData,
  StatusMember,
  StatusWaitingOn,
} from "@/projectStatus/contracts";

const ROLE_LABEL: Record<StatusMember["role"], string> = {
  owner: "Owner",
  co_owner: "Co-owner",
  collaborator: "Collaborator",
};

const CONFLICT_MESSAGE =
  "Someone else changed this Project first. The latest status is loaded.";

type MoveRef = {
  readonly moveId: string;
  readonly assigneeId: string | null;
  readonly blockedOn: string | null;
  readonly waitingOn: StatusWaitingOn | null;
};

function nameOf(status: ProjectStatusData, builderId: string | null): string {
  if (!builderId) {
    return "Nobody";
  }
  if (builderId === status.viewer.builderId) {
    return "You";
  }
  return (
    status.members.find((member) => member.builderId === builderId)?.name ??
    "A former member"
  );
}

function hasIt(status: ProjectStatusData, builderId: string): string {
  return builderId === status.viewer.builderId
    ? "You have it"
    : `${nameOf(status, builderId)} has it`;
}

function waitingLabel(
  status: ProjectStatusData,
  waitingOn: StatusWaitingOn,
): string {
  return waitingOn.kind === "outside"
    ? waitingOn.label
    : nameOf(status, waitingOn.builderId);
}

// ─── inline move actions ────────────────────────────────────────────────

interface MoveActionsProps {
  readonly status: ProjectStatusData;
  readonly move: MoveRef;
  readonly onChanged: () => Promise<void>;
}

/**
 * Assign a move, or mark it blocked and on whom it waits. Owners and
 * co-owners act on any open move; a collaborator only marks a move assigned
 * to them. Both write through the existing Project model change route.
 */
function MoveActions({ status, move, onChanged }: MoveActionsProps) {
  const formId = useId();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reason, setReason] = useState(move.blockedOn ?? "");
  const [waitKind, setWaitKind] = useState<string>(
    move.waitingOn?.kind === "member"
      ? `member:${move.waitingOn.builderId}`
      : move.waitingOn?.kind === "outside"
        ? "outside"
        : "nobody",
  );
  const [outside, setOutside] = useState(
    move.waitingOn?.kind === "outside" ? move.waitingOn.label : "",
  );
  const canEdit = status.viewer.canEditModel;
  const canBlock =
    canEdit ||
    (status.modelEnabled && move.assigneeId === status.viewer.builderId);
  if (!canBlock || status.modelRevision === null) {
    return null;
  }
  const revision = status.modelRevision;
  const stuck = move.blockedOn !== null || move.waitingOn !== null;

  async function apply(changes: ModelChangeInput[]): Promise<boolean> {
    setSaving(true);
    try {
      const result = await changeProjectModel(
        { ownerId: status.project.ownerId, projectId: status.project.id },
        revision,
        changes,
      );
      if (!result.ok) {
        toast.error(result.status === 409 ? CONFLICT_MESSAGE : result.message);
        if (result.status === 409) {
          await onChanged();
        }
        return false;
      }
      await onChanged();
      return true;
    } finally {
      setSaving(false);
    }
  }

  const waitingOn =
    waitKind === "outside"
      ? outside.trim()
        ? { label: outside.trim() }
        : null
      : waitKind.startsWith("member:")
        ? { builderId: waitKind.slice("member:".length) }
        : null;

  return (
    <div className={styles["actions"]}>
      {canEdit ? (
        <NativeSelect
          aria-label="Who has this move"
          value={move.assigneeId ?? ""}
          disabled={saving}
          onChange={(event) =>
            void apply([
              {
                kind: "assignMove",
                moveId: move.moveId,
                assigneeId: event.target.value || null,
              },
            ])
          }
        >
          <option value="">Unassigned</option>
          {status.members.map((member) => (
            <option key={member.builderId} value={member.builderId}>
              {nameOf(status, member.builderId)}
            </option>
          ))}
        </NativeSelect>
      ) : null}
      {stuck ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={saving}
          onClick={() =>
            void apply([
              {
                kind: "setMoveBlocked",
                moveId: move.moveId,
                blockedOn: null,
                waitingOn: null,
              },
            ])
          }
        >
          Unblock
        </Button>
      ) : null}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-expanded={open}
        aria-controls={formId}
        disabled={saving}
        onClick={() => setOpen((value) => !value)}
      >
        {stuck ? "Edit blocker" : "Mark blocked"}
      </Button>
      {open ? (
        <form
          id={formId}
          className={styles["form"]}
          onSubmit={(event) => {
            event.preventDefault();
            const blockedOn = reason.trim() || null;
            if (!blockedOn && !waitingOn) {
              toast.error("Say what it is blocked on or whom it waits on.");
              return;
            }
            void apply([
              {
                kind: "setMoveBlocked",
                moveId: move.moveId,
                blockedOn,
                waitingOn,
              },
            ]).then((saved) => {
              if (saved) {
                setOpen(false);
              }
            });
          }}
        >
          <div className={styles["field"]}>
            <label htmlFor={`${formId}-reason`}>Blocked on</label>
            <Input
              id={`${formId}-reason`}
              value={reason}
              maxLength={200}
              placeholder="What has to happen first"
              onChange={(event) => setReason(event.target.value)}
            />
          </div>
          <div className={styles["field"]}>
            <label htmlFor={`${formId}-waiting`}>Waiting on</label>
            <NativeSelect
              id={`${formId}-waiting`}
              value={waitKind}
              onChange={(event) => setWaitKind(event.target.value)}
            >
              <option value="nobody">Nobody in particular</option>
              {status.members.map((member) => (
                <option
                  key={member.builderId}
                  value={`member:${member.builderId}`}
                >
                  {nameOf(status, member.builderId)}
                </option>
              ))}
              <option value="outside">Someone outside the Project</option>
            </NativeSelect>
          </div>
          {waitKind === "outside" ? (
            <div className={styles["field"]}>
              <label htmlFor={`${formId}-outside`}>Who</label>
              <Input
                id={`${formId}-outside`}
                value={outside}
                maxLength={120}
                placeholder="The landlord, Stripe review…"
                onChange={(event) => setOutside(event.target.value)}
              />
            </div>
          ) : null}
          <div className={styles["formActions"]}>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={saving}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={saving}
              status={saving ? "pending" : undefined}
            >
              Save
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}

// ─── sections ───────────────────────────────────────────────────────────

function Section({
  title,
  count,
  empty,
  children,
}: {
  readonly title: string;
  readonly count: number;
  readonly empty: string;
  readonly children: ReactNode;
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <div className={styles["heading"]}>
        <h3 id={headingId}>{title}</h3>
        <span>{count}</span>
      </div>
      {count === 0 ? (
        <p className={styles["empty"]}>{empty}</p>
      ) : (
        <ul className={styles["list"]}>{children}</ul>
      )}
    </section>
  );
}

export interface ProjectStatusViewProps {
  readonly status: ProjectStatusData;
  readonly onChanged: () => Promise<void>;
  /** Optional people panel, rendered under the member list. */
  readonly people?: ReactNode;
  readonly now?: Date;
}

/** The "where is this at" view for one Project. */
export function ProjectStatusView({
  status,
  onChanged,
  people,
  now = new Date(),
}: ProjectStatusViewProps) {
  const viewerId = status.viewer.builderId;
  return (
    <div className={styles["status"]}>
      <div className={styles["summary"]} aria-label="Status summary">
        <span
          className={`${styles["pill"]} ${status.needsViewer > 0 ? styles["pillAttention"] : ""}`}
        >
          <strong>{status.needsViewer}</strong> waiting on you
        </span>
        <span className={styles["pill"]}>
          <strong>{status.blocked.length}</strong> blocked
        </span>
        <span className={styles["pill"]}>
          <strong>{status.inProgress.length}</strong> in progress
        </span>
        <span className={styles["pill"]}>
          <strong>{status.shipped.length}</strong> shipped in 14 days
        </span>
        {status.lastActivityAt ? (
          <span className={styles["pill"]}>
            Last activity {age(status.lastActivityAt, now)}
          </span>
        ) : null}
      </div>

      <div className={styles["columns"]}>
        <div className={styles["stack"]}>
          <Section
            title="Waiting on"
            count={status.waitingOn.length}
            empty="Nothing is waiting on anyone."
          >
            {status.waitingOn.map((item) => {
              const forViewer =
                item.waitingOn.kind === "member" &&
                item.waitingOn.builderId === viewerId;
              return (
                <li
                  key={item.kind === "move" ? item.moveId : item.taskId}
                  className={styles["item"]}
                >
                  <span className={styles["itemText"]}>{item.text}</span>
                  <span className={styles["meta"]}>
                    <span className={forViewer ? styles["forYou"] : undefined}>
                      {item.kind === "agentTask"
                        ? `${forViewer ? "You need" : `${waitingLabel(status, item.waitingOn)} needs`} to ${item.action === "start" ? "start" : "review"} an agent task`
                        : `Waiting on ${waitingLabel(status, item.waitingOn)}`}
                    </span>
                    {item.kind === "move" && item.reason ? (
                      <span>{item.reason}</span>
                    ) : null}
                    {item.kind === "move" && item.assigneeId ? (
                      <span>{hasIt(status, item.assigneeId)}</span>
                    ) : null}
                  </span>
                  {item.kind === "move" ? (
                    <MoveActions
                      status={status}
                      move={{
                        moveId: item.moveId,
                        assigneeId: item.assigneeId,
                        blockedOn: item.reason,
                        waitingOn: item.waitingOn,
                      }}
                      onChanged={onChanged}
                    />
                  ) : null}
                </li>
              );
            })}
          </Section>

          <Section
            title="Blocked"
            count={status.blocked.length}
            empty="Nothing is blocked."
          >
            {status.blocked.map((item) => (
              <li key={item.moveId} className={styles["item"]}>
                <span className={styles["itemText"]}>{item.text}</span>
                <span className={styles["meta"]}>
                  <span>Blocked: {item.blockedOn}</span>
                  {item.assigneeId ? (
                    <span>{hasIt(status, item.assigneeId)}</span>
                  ) : null}
                </span>
                <MoveActions
                  status={status}
                  move={{
                    moveId: item.moveId,
                    assigneeId: item.assigneeId,
                    blockedOn: item.blockedOn,
                    waitingOn: null,
                  }}
                  onChanged={onChanged}
                />
              </li>
            ))}
          </Section>

          <Section
            title="In progress"
            count={status.inProgress.length}
            empty={
              status.modelEnabled
                ? "No open next moves or live agent sessions."
                : "Next moves and agent work show here once Goals is on for your account."
            }
          >
            {status.inProgress.map((item) =>
              item.kind === "move" ? (
                <li key={item.moveId} className={styles["item"]}>
                  <span className={styles["itemText"]}>{item.text}</span>
                  <span className={styles["meta"]}>
                    <span
                      className={
                        item.assigneeId === viewerId
                          ? styles["forYou"]
                          : undefined
                      }
                    >
                      {item.assigneeId
                        ? hasIt(status, item.assigneeId)
                        : "Unassigned"}
                    </span>
                    {item.agent ? (
                      <span>
                        With {nameOf(status, item.agent.builderId)}’s{" "}
                        {item.agent.runner} agent
                      </span>
                    ) : item.tasked ? (
                      <span>Handed to an agent</span>
                    ) : null}
                  </span>
                  <MoveActions
                    status={status}
                    move={{
                      moveId: item.moveId,
                      assigneeId: item.assigneeId,
                      blockedOn: null,
                      waitingOn: null,
                    }}
                    onChanged={onChanged}
                  />
                </li>
              ) : (
                <li key={item.sessionId} className={styles["item"]}>
                  <span className={styles["itemText"]}>{item.summary}</span>
                  <span className={styles["meta"]}>
                    <span>
                      {nameOf(status, item.builderId)}’s {item.agent}, live
                    </span>
                    <span>{age(item.reportedAt, now)}</span>
                  </span>
                </li>
              ),
            )}
          </Section>
        </div>

        <div className={styles["stack"]}>
          <Section
            title="Shipped in the last 14 days"
            count={status.shipped.length}
            empty="Nothing logged in the last 14 days."
          >
            {status.shipped.map((item) => (
              <li key={`${item.kind}-${item.id}`} className={styles["item"]}>
                <span className={styles["itemText"]}>{item.title}</span>
                <span className={styles["meta"]}>
                  {item.builderId ? (
                    <span>{nameOf(status, item.builderId)}</span>
                  ) : null}
                  <span>{item.kind === "move" ? "Move done" : "Logged"}</span>
                  <span>{age(item.at, now)}</span>
                </span>
              </li>
            ))}
          </Section>

          <Section
            title="People"
            count={status.members.length}
            empty="No members."
          >
            {status.members.map((member) => (
              <li
                key={member.builderId}
                className={`${styles["item"]} ${styles["member"]}`}
              >
                <span className={styles["memberName"]}>
                  {member.profileHref ? (
                    <Link href={member.profileHref}>
                      {nameOf(status, member.builderId)}
                    </Link>
                  ) : (
                    <span>{nameOf(status, member.builderId)}</span>
                  )}
                  <span className={styles["meta"]}>
                    {member.lastActivity
                      ? `${member.lastActivity.label} · ${age(member.lastActivity.at, now)}`
                      : "No activity you can see yet"}
                  </span>
                </span>
                <span className={styles["role"]}>
                  {ROLE_LABEL[member.role]}
                </span>
              </li>
            ))}
          </Section>
          {people}
          <p className={styles["note"]}>
            Members see each other’s work marked Project members or Public.
            Private entries stay with the person who logged them.
          </p>
        </div>
      </div>
    </div>
  );
}

// ─── loader ─────────────────────────────────────────────────────────────

/** Loads one Project's status and reloads it after a change. */
export function useProjectStatus(projectId: string) {
  const [read, setRead] = useState<StatusRead<ProjectStatusData> | null>(null);
  const latest = useRef(0);
  const reload = useCallback(async () => {
    const request = latest.current + 1;
    latest.current = request;
    const result = await readProjectStatus(projectId);
    if (request === latest.current) {
      setRead(result);
    }
  }, [projectId]);
  useEffect(() => {
    setRead(null);
    void reload();
  }, [reload]);
  return { read, reload };
}

export function ProjectStatus({
  projectId,
  people,
}: {
  readonly projectId: string;
  /** Optional people panel mounted under the member list. */
  readonly people?: ReactNode;
}) {
  const { read, reload } = useProjectStatus(projectId);
  if (!read) {
    return (
      <div className={styles["notice"]} role="status" aria-busy="true">
        <Skeleton variant="title" className="h-5 w-40" />
        <span>Loading status…</span>
      </div>
    );
  }
  if (read.kind === "missing") {
    return (
      <p className={styles["notice"]} role="alert">
        This Project’s status is not available to you.
      </p>
    );
  }
  if (read.kind === "error") {
    return (
      <div className={styles["notice"]} role="alert">
        <span>{read.message}</span>
        <Button variant="secondary" size="sm" onClick={() => void reload()}>
          Retry
        </Button>
      </div>
    );
  }
  return (
    <ProjectStatusView status={read.value} onChanged={reload} people={people} />
  );
}
