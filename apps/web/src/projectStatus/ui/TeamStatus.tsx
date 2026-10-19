"use client";

import { Link } from "next-view-transitions";
import { useCallback, useEffect, useState } from "react";

import { readTeamStatus, type StatusRead } from "./api";
import styles from "./TeamStatus.module.css";

import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { age } from "@/projectModel/ui/format";
import type {
  ProjectStatus,
  StatusWaitingOn,
  TeamStatus as TeamStatusData,
} from "@/projectStatus/contracts";

const MAX_LINES = 3;

function personName(status: ProjectStatus, builderId: string): string {
  if (builderId === status.viewer.builderId) {
    return "you";
  }
  return (
    status.members.find((member) => member.builderId === builderId)?.name ??
    "a former member"
  );
}

function waitingName(status: ProjectStatus, waitingOn: StatusWaitingOn) {
  return waitingOn.kind === "outside"
    ? waitingOn.label
    : personName(status, waitingOn.builderId);
}

interface Line {
  readonly key: string;
  readonly text: string;
  readonly detail: string;
  readonly forViewer: boolean;
}

/** The few lines a card shows: waits on the viewer, then stuck, then moving. */
export function cardLines(status: ProjectStatus): Line[] {
  const viewerId = status.viewer.builderId;
  const waiting: Line[] = status.waitingOn.map((item) => ({
    key: item.kind === "move" ? item.moveId : item.taskId,
    text: item.text,
    detail:
      item.kind === "agentTask"
        ? `${item.action === "start" ? "Start" : "Review"} agent task · ${waitingName(status, item.waitingOn)}`
        : `Waiting on ${waitingName(status, item.waitingOn)}`,
    forViewer:
      item.waitingOn.kind === "member" && item.waitingOn.builderId === viewerId,
  }));
  const blocked: Line[] = status.blocked.map((item) => ({
    key: item.moveId,
    text: item.text,
    detail: `Blocked: ${item.blockedOn}`,
    forViewer: item.assigneeId === viewerId,
  }));
  const moving: Line[] = status.inProgress.map((item) =>
    item.kind === "move"
      ? {
          key: item.moveId,
          text: item.text,
          detail: item.assigneeId
            ? `In progress · ${personName(status, item.assigneeId)}`
            : "In progress",
          forViewer: item.assigneeId === viewerId,
        }
      : {
          key: item.sessionId,
          text: item.summary,
          detail: `${personName(status, item.builderId)}’s ${item.agent}, live`,
          forViewer: false,
        },
  );
  return [
    ...waiting.filter((line) => line.forViewer),
    ...waiting.filter((line) => !line.forViewer),
    ...blocked,
    ...moving,
  ].slice(0, MAX_LINES);
}

export function ProjectStatusCard({
  status,
  now = new Date(),
}: {
  readonly status: ProjectStatus;
  readonly now?: Date;
}) {
  const lines = cardLines(status);
  const latestShip = status.shipped[0];
  const headingId = `team-${status.project.id}`;
  return (
    <article className={styles["card"]} aria-labelledby={headingId}>
      <header className={styles["cardHeader"]}>
        <h2 id={headingId}>
          <Link href={status.project.href}>{status.project.title}</Link>
        </h2>
        {status.needsViewer > 0 ? (
          <span className={styles["attention"]}>
            {status.needsViewer} waiting on you
          </span>
        ) : null}
      </header>
      <p className={styles["counts"]}>
        <span>{status.blocked.length} blocked</span>
        <span>{status.waitingOn.length} waiting</span>
        <span>{status.inProgress.length} in progress</span>
        <span>{status.shipped.length} shipped in 14 days</span>
      </p>
      {lines.length > 0 ? (
        <ul className={styles["lines"]}>
          {lines.map((line) => (
            <li key={line.key}>
              <span className={styles["lineText"]}>{line.text}</span>
              <span
                className={
                  line.forViewer ? styles["lineForYou"] : styles["lineDetail"]
                }
              >
                {line.detail}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      <footer className={styles["cardFooter"]}>
        <span>
          {latestShip
            ? `Last shipped: ${latestShip.title} · ${age(latestShip.at, now)}`
            : "Nothing shipped in the last 14 days"}
        </span>
        <span>
          {status.members.length}{" "}
          {status.members.length === 1 ? "member" : "members"}
          {status.lastActivityAt
            ? ` · active ${age(status.lastActivityAt, now)}`
            : ""}
        </span>
      </footer>
    </article>
  );
}

/** Every Project the viewer is on, ordered by what needs them. */
export function TeamStatus() {
  const [read, setRead] = useState<StatusRead<TeamStatusData> | null>(null);
  const load = useCallback(async () => {
    setRead(await readTeamStatus());
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  if (!read) {
    return (
      <div className={styles["notice"]} role="status" aria-busy="true">
        <Skeleton variant="title" className="h-5 w-40" />
        <span>Loading your projects…</span>
      </div>
    );
  }
  if (read.kind !== "ready") {
    return (
      <div className={styles["notice"]} role="alert">
        <span>
          {read.kind === "error" ? read.message : "Could not load status."}
        </span>
        <Button variant="secondary" size="sm" onClick={() => void load()}>
          Retry
        </Button>
      </div>
    );
  }
  if (read.value.projects.length === 0) {
    return (
      <div className={styles["notice"]}>
        <span>
          No projects yet. Projects you own, co-own or collaborate on show up
          here.
        </span>
      </div>
    );
  }
  return (
    <div className={styles["team"]}>
      <ul className={styles["cards"]}>
        {read.value.projects.map((status) => (
          <li key={`${status.project.ownerId}/${status.project.id}`}>
            <ProjectStatusCard status={status} />
          </li>
        ))}
      </ul>
      {read.value.omitted > 0 ? (
        <p className={styles["note"]}>
          Showing 30 projects. {read.value.omitted} more are not shown here.
        </p>
      ) : null}
    </div>
  );
}
