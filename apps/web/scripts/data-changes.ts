#!/usr/bin/env tsx
/**
 * Compares the working-tree jobs snapshot and events artifact with a
 * committed version and writes a typed change set.
 *
 *   pnpm data:changes               compare with HEAD, advance the first-seen ledger and job history
 *   pnpm data:changes --base=<ref>  compare with any commit; the ledger and history are left alone
 *   pnpm data:changes --base-dir=<dir>
 *                                   compare with the published files in a
 *                                   directory (the snapshot store's live
 *                                   version, pulled by the refresh); the
 *                                   ledger and history advance as with HEAD
 *   --accept-ledger-moves           write the ledger even when the fold moves
 *                                   more than 5% of its first-seen dates
 *
 * The first-seen ledger (src/data/first-seen.json) records when each record
 * first appeared in a committed snapshot. The job history
 * (src/data/job-history.json) keeps every posting ever listed and when. Either
 * one, when missing, is rebuilt by replaying every committed version up to
 * the base.
 *
 * Removed jobs carry the reason the jobs refresh recorded, when the refresh
 * report in artifacts/ describes the working-tree snapshot.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { atomicJsonWrite } from "./atomic-write";

import { bundledSnapshotFile } from "../src/data/bundledSnapshots";
import { EventIdentityArtifactSchema } from "../src/events/eventChanges";
import {
  assertFirstSeenStable,
  FirstSeenLedgerSchema,
  type FirstSeenEntries,
  type FirstSeenLedger,
} from "../src/changes/firstSeen";
import {
  advanceJobHistory,
  EMPTY_JOB_HISTORY,
  JobHistorySchema,
  JobHistorySnapshotSchema,
  type JobHistory,
} from "../src/jobs/history/jobHistory";
import {
  JobIdentitySnapshotSchema,
  JobRemovalSchema,
  parseJobsSnapshot,
  type JobRemovalReason,
} from "../src/jobs/history/jobChanges";
import {
  advanceEvents,
  advanceJobs,
  computeDataChanges,
  type Snapshot,
} from "../src/reports/snapshotChanges";
import { EventsArtifactSchema } from "../src/events/schema";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const JOBS_PATH = bundledSnapshotFile("jobs");
const EVENTS_PATH = bundledSnapshotFile("events");
const LEDGER_PATH = join(appRoot, bundledSnapshotFile("firstSeen"));
const HISTORY_PATH = join(appRoot, bundledSnapshotFile("jobHistory"));
const OUTPUT_PATH = join(appRoot, "artifacts", "data-changes.json");
const REFRESH_REPORT_PATH = join(
  appRoot,
  "artifacts",
  "jobs-refresh-report.json",
);

const RefreshRemovalsSchema = z.object({
  generatedAt: z.string(),
  removals: z.object({ jobs: z.array(JobRemovalSchema) }),
});

/** Removal reasons from the refresh that wrote the snapshot at `generatedAt`. */
function jobRemovalReasons(generatedAt: string): Map<string, JobRemovalReason> {
  if (!existsSync(REFRESH_REPORT_PATH)) {
    return new Map();
  }
  const report = RefreshRemovalsSchema.safeParse(
    JSON.parse(readFileSync(REFRESH_REPORT_PATH, "utf8")),
  );
  if (!report.success || report.data.generatedAt !== generatedAt) {
    return new Map();
  }
  return new Map(
    report.data.removals.jobs.map((removal) => [removal.id, removal.reason]),
  );
}

function git(...args: string[]): string {
  return execFileSync("git", args, {
    cwd: appRoot,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  });
}

const JsonValueSchema = z.json();
type JsonValue = z.infer<typeof JsonValueSchema>;

function committedJson(ref: string, path: string): JsonValue {
  return JsonValueSchema.parse(JSON.parse(git("show", `${ref}:./${path}`)));
}

function workingJson(path: string): JsonValue {
  return JsonValueSchema.parse(
    JSON.parse(readFileSync(join(appRoot, path), "utf8")),
  );
}

/** Commits that changed one file up to the base, oldest first. */
function committedVersions(base: string, path: string): string[] {
  return git("log", "--reverse", "--format=%H", base, "--", path)
    .split("\n")
    .filter(Boolean);
}

/** Folds every committed version of one file, oldest first, into entries. */
function replay<T>(
  base: string,
  path: string,
  parse: (json: JsonValue) => Snapshot<T>,
  advance: (
    entries: FirstSeenEntries,
    before: Snapshot<T>,
    after: Snapshot<T>,
  ) => FirstSeenEntries,
): { entries: FirstSeenEntries; versions: number } {
  const commits = committedVersions(base, path);
  let entries: FirstSeenEntries = {};
  let previous: Snapshot<T> | null = null;
  for (const commit of commits) {
    const current = parse(committedJson(commit, path));
    entries = advance(
      entries,
      previous ?? { generatedAt: current.generatedAt, records: [] },
      current,
    );
    previous = current;
  }
  return { entries, versions: commits.length };
}

function rebuildLedger(base: string): FirstSeenLedger {
  const jobs = replay(
    base,
    JOBS_PATH,
    (json) => {
      const snapshot = JobIdentitySnapshotSchema.parse(json);
      return { generatedAt: snapshot.generatedAt, records: snapshot.jobs };
    },
    advanceJobs,
  );
  const events = replay(
    base,
    EVENTS_PATH,
    (json) => EventIdentityArtifactSchema.parse(json),
    advanceEvents,
  );
  console.log(
    `Rebuilt first-seen ledger from ${jobs.versions} jobs and ${events.versions} events versions`,
  );
  const timestamps = [
    ...Object.values(jobs.entries),
    ...Object.values(events.entries),
  ]
    .map((entry) => entry.firstSeenAt)
    .sort((left, right) => Date.parse(left) - Date.parse(right));
  return {
    updatedAt: timestamps.at(-1) ?? new Date(0).toISOString(),
    jobs: jobs.entries,
    events: events.entries,
    liveness: {},
  };
}

function rebuildHistory(base: string): JobHistory {
  const commits = committedVersions(base, JOBS_PATH);
  const history = commits.reduce(
    (folded, commit) =>
      advanceJobHistory(
        folded,
        JobHistorySnapshotSchema.parse(committedJson(commit, JOBS_PATH)),
      ),
    EMPTY_JOB_HISTORY,
  );
  console.log(
    `Rebuilt job history from ${commits.length} jobs versions (${history.snapshots.length} snapshots)`,
  );
  return history;
}

function main(): void {
  const baseArgument = process.argv.find((argument) =>
    argument.startsWith("--base="),
  );
  const baseDir = process.argv
    .find((argument) => argument.startsWith("--base-dir="))
    ?.slice("--base-dir=".length);
  if (baseArgument && baseDir) {
    throw new Error("Pass --base or --base-dir, not both");
  }
  const base = baseArgument?.slice("--base=".length) || "HEAD";
  // A pulled store version is the published state, like HEAD in bundled mode.
  const advancesLedger = baseDir !== undefined || base === "HEAD";
  const before = (path: string): JsonValue =>
    baseDir === undefined
      ? committedJson(base, path)
      : JsonValueSchema.parse(
          JSON.parse(readFileSync(join(baseDir, basename(path)), "utf8")),
        );

  const jobsBefore = parseJobsSnapshot(before(JOBS_PATH));
  const jobsAfter = parseJobsSnapshot(workingJson(JOBS_PATH));
  const eventsBefore = EventsArtifactSchema.parse(before(EVENTS_PATH));
  const eventsAfter = EventsArtifactSchema.parse(workingJson(EVENTS_PATH));

  if (baseDir !== undefined && !existsSync(LEDGER_PATH)) {
    throw new Error(`${LEDGER_PATH} is missing; pull the store version first`);
  }
  const ledger = existsSync(LEDGER_PATH)
    ? FirstSeenLedgerSchema.parse(JSON.parse(readFileSync(LEDGER_PATH, "utf8")))
    : rebuildLedger(base);

  const result = computeDataChanges({
    jobs: {
      before: { generatedAt: jobsBefore.generatedAt, records: jobsBefore.jobs },
      after: { generatedAt: jobsAfter.generatedAt, records: jobsAfter.jobs },
    },
    events: { before: eventsBefore, after: eventsAfter },
    ledger,
    jobRemovalReasons: jobRemovalReasons(jobsAfter.generatedAt),
  });

  // Nothing is written, not even the change set, when the guard trips.
  if (advancesLedger && !process.argv.includes("--accept-ledger-moves")) {
    assertFirstSeenStable(ledger, result.ledger);
  }
  atomicJsonWrite(OUTPUT_PATH, {
    base: baseDir === undefined ? base : `store:${jobsBefore.generatedAt}`,
    ...result.changes,
  });
  if (advancesLedger) {
    atomicJsonWrite(LEDGER_PATH, result.ledger);
    if (baseDir !== undefined && !existsSync(HISTORY_PATH)) {
      throw new Error(
        `${HISTORY_PATH} is missing; pull the store version first`,
      );
    }
    const history = existsSync(HISTORY_PATH)
      ? JobHistorySchema.parse(JSON.parse(readFileSync(HISTORY_PATH, "utf8")))
      : rebuildHistory(base);
    atomicJsonWrite(
      HISTORY_PATH,
      advanceJobHistory(
        history,
        JobHistorySnapshotSchema.parse(workingJson(JOBS_PATH)),
      ),
    );
  }

  const { jobs, events, savedEventAlerts } = result.changes;
  const removalCounts = new Map<string, number>();
  for (const { reason } of jobs.removed) {
    const label = reason ?? "no report";
    removalCounts.set(label, (removalCounts.get(label) ?? 0) + 1);
  }
  const removalSummary = [...removalCounts]
    .map(([reason, count]) => `${count} ${reason}`)
    .join(", ");
  console.log(
    `jobs   +${jobs.added.length} reopened ${jobs.reopened.length} -${jobs.removed.length}${removalSummary ? ` (${removalSummary})` : ""} changed ${jobs.changed.length}`,
  );
  console.log(
    `events +${events.added.length} -${events.removed.length} (${events.removed.filter((removal) => removal.reason === "withdrawn").length} withdrawn) changed ${events.changed.length}`,
  );
  console.log(
    `saved-event alerts ${savedEventAlerts.length} -> ${OUTPUT_PATH}`,
  );
}

main();
