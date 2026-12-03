"use client";

import type { ProjectGoal, ProjectPart } from "@buffalo/schema";
import { useMemo } from "react";

import bold from "./ProjectBold.module.css";
import model from "./ProjectModel.module.css";
import type { ProjectRow } from "./tableModel";

import { Button } from "@/components/ui/Button";
import { rankMoves } from "@/projectModel/core";
import {
  daysLeftLabel,
  formatDay,
  formatNumber,
  goalPercent,
} from "@/projectModel/ui/format";
import { useModelProject } from "@/projectModel/ui/useModelProject";
import { useProjectBrief } from "@/projectModel/ui/useProjectBrief";

function Meter({ percent, label }: { percent: number; label: string }) {
  return (
    <span
      className={model["meter"]}
      role="img"
      aria-label={label}
      data-done={percent >= 100 ? "" : undefined}
    >
      <span
        style={{ scale: `${Math.max(0, Math.min(100, percent)) / 100} 1` }}
      />
    </span>
  );
}

function GoalLine({ goal, now }: { goal: ProjectGoal; now: Date }) {
  const percent = goalPercent(goal);
  return (
    <li className={model["line"]}>
      <span className={model["name"]}>{goal.title}</span>
      <Meter percent={percent} label={`${goal.title}: ${percent}% of target`} />
      <span className={model["value"]}>
        {goal.current === null ? "no number yet" : formatNumber(goal.current)}
        {" of "}
        {formatNumber(goal.target)} {goal.unit}
        {goal.targetDate ? (
          <span>
            {" · "}by {formatDay(goal.targetDate, now)}
            {" · "}
            {daysLeftLabel(goal.targetDate, now)}
          </span>
        ) : null}
      </span>
    </li>
  );
}

function PartLine({ part }: { part: ProjectPart }) {
  return (
    <li className={model["line"]}>
      <span className={model["name"]}>
        {part.name}
        {part.state ? <span>{part.state}</span> : null}
      </span>
      {part.progress === null ? (
        <span />
      ) : (
        <Meter
          percent={part.progress}
          label={`${part.name}: about ${part.progress}%`}
        />
      )}
      <span className={model["value"]}>
        {part.progress === null ? "not read yet" : `about ${part.progress}%`}
      </span>
      {part.gaps.length > 0 ? (
        <span className={model["gaps"]}>{part.gaps.join(" · ")}</span>
      ) : null}
    </li>
  );
}

/**
 * What the owners and their agents work toward, read from the same model the
 * CLI's `buffalo brief` loads: the goals with their numbers, the parts with
 * their gaps, and the ranked next moves. Shown to owners only; anyone the
 * Project model isn't open to, and any project with no Project record behind
 * it, sees nothing here.
 */
export function ProjectModelSection({ row }: { row: ProjectRow }) {
  const repo = row.linked || !row.projectId ? null : row.projectId;
  const projectId = useModelProject(repo);
  if (!projectId) {
    return null;
  }
  return <ModelBody projectId={projectId} />;
}

function ModelBody({ projectId }: { projectId: string }) {
  const { status, brief, error, reload } = useProjectBrief(projectId);
  const now = useMemo(() => new Date(), []);
  const ranked = useMemo(() => (brief ? rankMoves(brief.model) : []), [brief]);
  if (status === "disabled" || (!brief && status !== "error")) {
    return null;
  }
  if (!brief) {
    return (
      <p className={bold["problem"]} role="status">
        {error ?? "Couldn’t load where it’s going."}{" "}
        <Button variant="ghost" size="xs" onClick={() => void reload()}>
          Try now
        </Button>
      </p>
    );
  }
  if (brief.context.access !== "edit") {
    return null;
  }
  const { goals, parts, ambition } = brief.model;
  if (goals.length === 0 && parts.length === 0 && ranked.length === 0) {
    return null;
  }
  const goalName = (id: string) =>
    goals.find((goal) => goal.id === id)?.title ?? "";
  return (
    <>
      {goals.length > 0 || ambition ? (
        <section className={bold["section"]} aria-label="Goals">
          <div className={bold["sectionHead"]}>
            <h2 className={bold["sectionLabel"]}>Goals</h2>
            {goals.length > 0 ? (
              <span className={bold["sectionCount"]}>{goals.length}</span>
            ) : null}
          </div>
          {ambition ? <p className={model["ambition"]}>{ambition}</p> : null}
          <ul className={model["list"]}>
            {goals.map((goal) => (
              <GoalLine key={goal.id} goal={goal} now={now} />
            ))}
          </ul>
        </section>
      ) : null}
      {parts.length > 0 ? (
        <section className={bold["section"]} aria-label="Parts">
          <div className={bold["sectionHead"]}>
            <h2 className={bold["sectionLabel"]}>Parts</h2>
            <span className={bold["sectionCount"]}>{parts.length}</span>
          </div>
          <ul className={model["list"]}>
            {parts.map((part) => (
              <PartLine key={part.id} part={part} />
            ))}
          </ul>
        </section>
      ) : null}
      {ranked.length > 0 ? (
        <section className={bold["section"]} aria-label="Next moves">
          <div className={bold["sectionHead"]}>
            <h2 className={bold["sectionLabel"]}>Next moves</h2>
            <span className={bold["sectionCount"]}>
              {Math.min(ranked.length, 5)}
            </span>
          </div>
          <ol className={model["list"]}>
            {ranked.slice(0, 5).map((move, index) => (
              <li key={move.id} className={model["move"]}>
                <span className={model["rank"]}>{index + 1}</span>
                <span className={model["name"]}>{move.text}</span>
                <span
                  className={model["value"]}
                  title={move.goalIds.map(goalName).filter(Boolean).join(" · ")}
                >
                  {move.goalIds.map(goalName).filter(Boolean).join(" · ")}
                </span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </>
  );
}
