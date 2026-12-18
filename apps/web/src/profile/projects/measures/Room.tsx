"use client";

import styles from "./ProjectsTable.module.css";

import { Link } from "@/components/common/Link";
import { Spread } from "@/components/patterns/Cells";
import { STAGES, stageWord } from "@/components/patterns/Instrument";
import { Skeleton } from "@/components/ui/Skeleton";
import type { Around } from "@/profile/projects/around";
import type { YourProject } from "@/profile/public/record/ownerActions";
import type { QueueItem } from "@/projectRecord/queue";
import type { ProjectReadings } from "@/projectRecord/readings";

/*
 * The room, above the rows (12/18): where every project in view stands by
 * Stage, four counts of what happened this week, and what is open in Buffalo
 * around them. The same facts the rows carry, summed; nothing is ranked.
 */

/** One count in the room: a number, then what it counts. */
function Fact({
  n,
  of,
  words,
  attention = false,
}: {
  n: number;
  of?: number | undefined;
  words: string;
  attention?: boolean;
}) {
  return (
    <div className={styles["fact"]} data-attention={attention || undefined}>
      <dd>
        {n}
        {of === undefined ? null : (
          <span className={styles["factOf"]}> of {of}</span>
        )}
      </dd>
      <dt>{words}</dt>
    </div>
  );
}

export function Room({
  projects,
  read,
  loading,
  queue,
  around,
}: {
  /** The projects in view: yours, or one team's. */
  projects: readonly YourProject[];
  read: Readonly<Record<string, ProjectReadings>>;
  loading: boolean;
  queue: readonly QueueItem[] | null;
  /** What is open in Buffalo; left out where the page didn't read it. */
  around?: Around | undefined;
}) {
  const n = projects.length;
  const ids = new Set(projects.map((item) => item.project.id));
  const rs = projects.flatMap((item) => {
    const r = read[item.project.id];
    return r ? [r] : [];
  });
  const moving = rs.filter((r) => (r.measures.weekDays.at(-1) ?? 0) > 0);
  const live = rs.filter((r) => (r.measures.happened.at(-1)?.live ?? 0) > 0);
  const quiet = rs.filter((r) => r.reports.progress && r.quiet);
  const yours = (queue ?? []).filter(
    (item) => item.holder.kind === "you" && ids.has(item.projectId),
  );
  const parts = STAGES.map((stage) => ({
    key: stage,
    word: stageWord(stage),
    count: projects.filter((item) => item.project.stage === stage).length,
  }));
  return (
    <section className={styles["room"]} aria-label="Across these projects">
      <div className={styles["roomSpread"]}>
        <Spread
          parts={parts}
          label={`By Stage: ${parts
            .filter((part) => part.count)
            .map((part) => `${part.count} ${part.word}`)
            .join(", ")}`}
        />
      </div>
      {loading && !rs.length ? (
        <Skeleton variant="text" />
      ) : (
        <dl className={styles["facts"]}>
          <Fact n={moving.length} of={n} words="moving this week" />
          <Fact n={live.length} words="went live this week" />
          <Fact n={yours.length} words="waiting on you" />
          <Fact
            n={quiet.length}
            words="quiet 14 days or more"
            attention={quiet.length > 0}
          />
        </dl>
      )}
      {around ? (
        <p className={styles["roomAround"]}>
          <span className={styles["roomAroundHead"]}>In Buffalo now</span>
          <Link href="/funding">{around.openPrograms} open programs</Link>
          {around.jobs === null ? null : (
            <Link href="/jobs">{around.jobs.toLocaleString("en-US")} jobs</Link>
          )}
          <Link href={around.night.href}>{around.night.day}</Link>
        </p>
      ) : null}
    </section>
  );
}
