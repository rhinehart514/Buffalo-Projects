#!/usr/bin/env tsx
/**
 * Compares the working-tree jobs snapshot and events artifact with a
 * committed version and writes a typed change set.
 *
 *   pnpm data:changes               compare with HEAD, advance the first-seen ledger
 *   pnpm data:changes --base=<ref>  compare with any commit; the ledger is left alone
 *
 * The first-seen ledger (src/data/first-seen.json) records when each record
 * first appeared in a committed snapshot. Without one, it is rebuilt by
 * replaying every committed version of both files up to the base.
 */
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { EventIdentityArtifactSchema } from "../src/changes/events";
import {
  FirstSeenLedgerSchema,
  type FirstSeenEntries,
  type FirstSeenLedger,
} from "../src/changes/firstSeen";
import {
  JobIdentitySnapshotSchema,
  parseJobsSnapshot,
} from "../src/changes/jobs";
import {
  advanceEvents,
  advanceJobs,
  computeDataChanges,
  type Snapshot,
} from "../src/changes/snapshotChanges";
import { EventsArtifactSchema } from "../src/events/schema";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const JOBS_PATH = "src/data/jobs-snapshot.json";
const EVENTS_PATH = "src/data/buffalo-events.json";
const LEDGER_PATH = join(appRoot, "src", "data", "first-seen.json");
const OUTPUT_PATH = join(appRoot, "artifacts", "data-changes.json");

function git(...args: string[]): string {
  return execFileSync("git", args, {
    cwd: appRoot,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  });
}

function committedJson(ref: string, path: string): unknown {
  return JSON.parse(git("show", `${ref}:./${path}`));
}

function workingJson(path: string): unknown {
  return JSON.parse(readFileSync(join(appRoot, path), "utf8"));
}

function atomicJsonWrite(path: string, value: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  const temporaryPath = `${path}.tmp`;
  writeFileSync(temporaryPath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  renameSync(temporaryPath, path);
}

/** Folds every committed version of one file, oldest first, into entries. */
function replay<T>(
  base: string,
  path: string,
  parse: (json: unknown) => Snapshot<T>,
  advance: (
    entries: FirstSeenEntries,
    before: Snapshot<T>,
    after: Snapshot<T>,
  ) => FirstSeenEntries,
): { entries: FirstSeenEntries; versions: number } {
  const commits = git("log", "--reverse", "--format=%H", base, "--", path)
    .split("\n")
    .filter(Boolean);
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
  };
}

function main(): void {
  const baseArgument = process.argv.find((argument) =>
    argument.startsWith("--base="),
  );
  const base = baseArgument?.slice("--base=".length) || "HEAD";

  const jobsBefore = parseJobsSnapshot(committedJson(base, JOBS_PATH));
  const jobsAfter = parseJobsSnapshot(workingJson(JOBS_PATH));
  const eventsBefore = EventsArtifactSchema.parse(
    committedJson(base, EVENTS_PATH),
  );
  const eventsAfter = EventsArtifactSchema.parse(workingJson(EVENTS_PATH));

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
  });

  atomicJsonWrite(OUTPUT_PATH, { base, ...result.changes });
  if (base === "HEAD") {
    atomicJsonWrite(LEDGER_PATH, result.ledger);
  }

  const { jobs, events, savedEventAlerts } = result.changes;
  console.log(
    `jobs   +${jobs.added.length} reopened ${jobs.reopened.length} -${jobs.removed.length} changed ${jobs.changed.length}`,
  );
  console.log(
    `events +${events.added.length} -${events.removed.length} (${events.removed.filter((removal) => removal.reason === "withdrawn").length} withdrawn) changed ${events.changed.length}`,
  );
  console.log(
    `saved-event alerts ${savedEventAlerts.length} -> ${OUTPUT_PATH}`,
  );
}

main();
