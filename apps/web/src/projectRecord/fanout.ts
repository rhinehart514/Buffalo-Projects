import {
  checkDataSchema,
  sortFanoutRows,
  type FanoutRow,
  type RecordEvent,
  type RecordLoop,
  type RecordRun,
} from "@buffalo/schema";

/**
 * One run read back as one table: per project, where its share stands and the
 * check its runner recorded under the run's skill. Pure; the store brings the
 * run, its loops and the checks.
 */

export interface FanoutProject {
  readonly id: string;
  readonly name: string;
}

function statusOf(
  loop: RecordLoop | undefined,
  now: Date,
): FanoutRow["status"] {
  if (!loop) {
    return "skipped";
  }
  if (loop.state === "closed") {
    return loop.outcome === "done" ? "done" : "dropped";
  }
  return loop.claim && Date.parse(loop.claim.until) > now.getTime()
    ? "running"
    : "waiting";
}

/** The check that answers this run on one project: from the close, else the newest since it went out. */
export function checkFor(
  run: Pick<RecordRun, "skill" | "createdAt">,
  loop: RecordLoop | undefined,
  checks: readonly RecordEvent[],
): RecordEvent | null {
  const named = checks.filter(
    (event) =>
      event.kind === "check" &&
      checkDataSchema.safeParse(event.data).data?.name === run.skill,
  );
  const evidence = loop
    ? named.find((event) => loop.evidence.includes(event.id))
    : undefined;
  if (evidence) {
    return evidence;
  }
  return (
    named
      .filter((event) => event.at >= run.createdAt)
      .sort((a, b) => b.at.localeCompare(a.at))[0] ?? null
  );
}

export function fanoutRows(input: {
  readonly run: RecordRun;
  readonly projects: ReadonlyMap<string, FanoutProject>;
  readonly loops: ReadonlyMap<string, RecordLoop>;
  /** Checks per project: the closing evidence and the newest by name. */
  readonly checks: ReadonlyMap<string, readonly RecordEvent[]>;
  readonly now: Date;
}): FanoutRow[] {
  const rows: FanoutRow[] = [];
  for (const [projectId, item] of Object.entries(input.run.items)) {
    const project = input.projects.get(projectId);
    if (!project) {
      continue;
    }
    if ("skipped" in item) {
      rows.push({
        projectId,
        projectName: project.name,
        status: "skipped",
        result: null,
        line: item.skipped,
        by: null,
        at: null,
      });
      continue;
    }
    const loop = input.loops.get(item.loopId);
    const check = checkFor(input.run, loop, input.checks.get(projectId) ?? []);
    const data = check ? checkDataSchema.safeParse(check.data).data : undefined;
    rows.push({
      projectId,
      projectName: project.name,
      status: statusOf(loop, input.now),
      result: data?.result ?? null,
      line: check?.title ?? null,
      by:
        check?.actor.kind === "agent"
          ? check.actor.label
          : input.run.runner.label,
      at: check?.at ?? loop?.closedAt ?? null,
    });
  }
  return sortFanoutRows(rows);
}
