"use client";

import { useState } from "react";

import type { ProjectsModel, Turn, WorkspaceProject } from "./contracts";
import styles from "./Workspace.module.css";

import { Plate, type PlateTone } from "@/components/composition/Plate";
import {
  CalendarChart,
  StackChart,
  UnitGrid,
} from "@/components/composition/RecordMarks";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

/** The plate a project opens on says whose turn it is. */
const PLATE_FOR_TURN: Record<Turn, PlateTone> = {
  yours: "raised",
  agent: "ink",
  someone: "paper",
  nobody: "paper",
};

function ProjectInside({
  project,
  weekLabels,
}: {
  project: WorkspaceProject;
  weekLabels: readonly string[];
}) {
  return (
    <Plate
      tone={PLATE_FOR_TURN[project.turn]}
      className={styles["inside"]}
      aria-label={project.name}
    >
      <div className={styles["stack"]}>
        <div className={styles["spread"]}>
          <p className={styles["label"]}>{project.turnWord}</p>
          <p className={cn(styles["meta"], styles["quiet"])}>
            {project.commits} commits in four weeks
          </p>
        </div>
        <h2 className={styles["headline"]}>{project.name}</h2>
        <p className={cn(styles["meta"], styles["quiet"])}>{project.line}</p>
      </div>

      {project.goal ? (
        <div className={styles["stack"]}>
          <p className={styles["figure"]}>{project.goal.figure}</p>
          <p className={cn(styles["meta"], styles["quiet"])}>
            {project.goal.says}
          </p>
          <UnitGrid
            total={project.goal.squares}
            filled={project.goal.filled}
            width={480}
            columns={25}
            gap={4}
            emphasis="signal"
            label={project.goal.says}
          />
        </div>
      ) : null}

      {project.nextMoves.length > 0 ? (
        <div className={styles["moves"]}>
          <p className={styles["label"]}>Next</p>
          {project.nextMoves.map((move) => (
            <div key={move.id} className={styles["move"]}>
              <div>
                <p>{move.title}</p>
                <p className={cn(styles["meta"], styles["quiet"])}>
                  {move.why}
                </p>
              </div>
              {move.takenBy ? (
                <span className={cn(styles["meta"], styles["quiet"])}>
                  {move.takenBy}
                </span>
              ) : (
                <Button size="sm" variant="secondary">
                  Hand to an agent
                </Button>
              )}
            </div>
          ))}
        </div>
      ) : null}

      <div className={styles["stack"]}>
        <StackChart
          series={project.fourWeeks}
          width={480}
          cell={6}
          gap={2}
          columnsPerDay={2}
          weekGap={16}
          latestDays={7}
          label={`${project.commits} commits in four weeks. One square is one commit.`}
        />
        <div aria-hidden className={cn(styles["weeks"], styles["quiet"])}>
          {weekLabels.map((week) => (
            <span key={week}>{week}</span>
          ))}
        </div>
      </div>
    </Plate>
  );
}

/**
 * Projects. A dense list on the left; the selected project opens in place on
 * the right, so nothing navigates away. Yours sort first.
 */
export function ProjectsWorkspace({ model }: { model: ProjectsModel }) {
  const [selectedId, setSelectedId] = useState(model.projects[0]?.id);
  const selected =
    model.projects.find((project) => project.id === selectedId) ??
    model.projects[0];

  return (
    <div className={styles["workspace"]}>
      <div className={styles["list"]}>
        <div className={cn(styles["spread"], styles["listHead"])}>
          <h1 className={styles["label"]}>Projects</h1>
          <p className={cn(styles["meta"], styles["muted"])}>
            A square is a day, a row is a week. Darker is more commits.
          </p>
        </div>
        {model.projects.map((project) => (
          <button
            key={project.id}
            type="button"
            aria-current={project.id === selected?.id}
            onClick={() => setSelectedId(project.id)}
            className={cn(styles["row"], styles["projectRow"])}
          >
            <span className={styles["rowName"]}>{project.name}</span>
            <span
              className={cn(
                styles["meta"],
                project.turn === "yours" ? styles["yours"] : styles["muted"],
              )}
            >
              {project.turnWord}
            </span>
            <CalendarChart
              series={project.fourWeeks}
              width={72}
              label={`${project.commits} commits in four weeks`}
            />
            <span className={cn(styles["count"], styles["muted"])}>
              {project.commits}
            </span>
          </button>
        ))}
      </div>
      {selected ? (
        <ProjectInside project={selected} weekLabels={model.weekLabels} />
      ) : null}
    </div>
  );
}
