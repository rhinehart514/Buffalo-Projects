"use client";

import type { CSSProperties, ReactNode } from "react";

import styles from "./ShellYours.module.css";

import { Link } from "@/components/common/Link";
import { StageIcon } from "@/components/patterns/Instrument";
import { PROJECTS_PATH } from "@/lib/pagePaths";
import { cn } from "@/lib/utils";
import { STAGE } from "@/profile/public/record/words";
import type { ShellProject } from "@/profile/yourProjects";
import { ROW_DAYS, STRIP_DAYS } from "@/profile/yourProjects";
import { useShellYours } from "@/profile/yourProjectsStore";

/** Rows shown before "Your projects" has to hold the rest. */
const ROWS = 6;

const EMPTY_STRIP: readonly (0 | 1)[] = Array.from(
  { length: STRIP_DAYS },
  () => 0,
);

const EMPTY_WEEK = EMPTY_STRIP.slice(0, ROW_DAYS);

/** Days as dots, a week to a group, oldest first; today is the last. */
function Dots({
  days,
  size,
}: {
  days: readonly (0 | 1)[];
  size: "strip" | "row";
}) {
  const weeks = Array.from({ length: Math.ceil(days.length / 7) }, (_, w) =>
    days.slice(w * 7, w * 7 + 7),
  );
  return (
    <span className={styles[size]} aria-hidden>
      {weeks.map((week, w) => (
        <span key={w} className={styles["week"]}>
          {week.map((day, d) => (
            <span
              key={d}
              className={styles["dot"]}
              data-on={day === 1 ? "" : undefined}
              data-today={
                w === weeks.length - 1 && d === week.length - 1 ? "" : undefined
              }
              style={{ "--i": w * 7 + d } as CSSProperties}
            />
          ))}
        </span>
      ))}
    </span>
  );
}

/** The four weeks of work every project's sources saw, under who you are. */
export function YoursStrip({
  menu = false,
}: {
  /** In a phone's menu: the days are read when it opens, not on every page. */
  menu?: boolean;
}) {
  const yours = useShellYours(menu);
  const strip = yours?.strip ?? EMPTY_STRIP;
  let says: ReactNode = null;
  if (yours?.sourced === false) {
    says = (
      <Link href={`${PROJECTS_PATH}?view=sources`} className={styles["ask"]}>
        Connect GitHub or your site to count your days
      </Link>
    );
  } else if (yours?.sourced) {
    says = (
      <>
        <b>{yours.daysWorked}</b> of {STRIP_DAYS} days worked
        {yours.pace === null ? null : (
          <>
            {" · pace "}
            <b>{yours.pace.toFixed(1)}×</b>
          </>
        )}
      </>
    );
  }
  return (
    <div
      className={styles["stripWrap"]}
      data-ready={yours && yours.sourced !== null ? "" : undefined}
    >
      <Dots days={strip} size="strip" />
      <p className={styles["says"]}>
        {says}
        {yours?.sourced ? (
          <span className="sr-only">
            {" "}
            in the last four weeks, from your connected sources
          </span>
        ) : null}
      </p>
    </div>
  );
}

function ProjectRow({
  project,
  current,
  onNavigate,
}: {
  project: ShellProject;
  current: boolean;
  onNavigate?: (() => void) | undefined;
}) {
  const worked = project.week?.filter((day) => day === 1).length;
  return (
    <Link
      href={project.path}
      aria-current={current ? "page" : undefined}
      className={cn(styles["project"], project.quiet && styles["quiet"])}
      title={`${project.name} · ${STAGE[project.stage].word}`}
      onClick={onNavigate}
    >
      {/* Its Stage, as the Projects table draws it. */}
      <span className={styles["face"]} data-stage={project.stage} aria-hidden>
        <StageIcon stage={project.stage} size={14} />
      </span>
      <span className={styles["name"]}>{project.name}</span>
      <span className="sr-only">
        , {STAGE[project.stage].word}
        {worked === undefined ? null : `, worked ${worked} of the last 7 days`}
      </span>
      <Dots days={project.week ?? EMPTY_WEEK} size="row" />
    </Link>
  );
}

/** Each of your projects, one click from anywhere, under Your projects. */
export function YourProjectRows({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: (() => void) | undefined;
}) {
  const yours = useShellYours();
  if (!yours?.projects.length) {
    return null;
  }
  const isHere = (project: ShellProject) =>
    pathname === project.path || pathname.startsWith(`${project.path}/`);
  // The first few, and the one you're in wherever it falls.
  const shown = yours.projects.filter(
    (project, index) => index < ROWS || isHere(project),
  );
  return (
    <ul className={styles["projects"]}>
      {shown.map((project) => (
        <li key={project.id}>
          <ProjectRow
            project={project}
            current={isHere(project)}
            onNavigate={onNavigate}
          />
        </li>
      ))}
    </ul>
  );
}

/** How many projects Your projects holds, once read. */
export function useYourProjectCount(): number | null {
  return useShellYours()?.projects.length ?? null;
}
