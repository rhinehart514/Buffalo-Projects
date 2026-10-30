#!/usr/bin/env tsx
/**
 * Moves first-seen dates in a ledger back to the earliest evidence we hold
 * for the same key. Dry run by default: prints how many entries would change.
 *
 *   npx tsx scripts/repair-first-seen.ts [--ledger=<path>] [--history=<path>]
 *                                        [--evidence=<ledger.json>]... [--write]
 *
 * Evidence, all of it our own record of listing a posting:
 *   git       every committed version of src/data/first-seen.json
 *   history   the job history (default: job-history.json next to the
 *             ledger), whose first span opens when we first listed the
 *             posting, carried across re-issued IDs
 *   files     any other ledger copies passed with --evidence (older store
 *             versions, backups)
 *
 * Dates only ever move earlier, and no key is added or removed. With --write
 * the ledger is copied to <ledger>.bak-<UTC timestamp> first. In storage mode
 * the published ledger is the store's current version: pull it, repair the
 * pulled copy, and publish it as a new version.
 */
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { atomicJsonWrite } from "./atomic-write";

import { FirstSeenLedgerSchema } from "../src/changes/firstSeen";
import { addEvidence, repairFirstSeen } from "../src/changes/firstSeenRepair";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const COMMITTED_LEDGER = "src/data/first-seen.json";

const LooseLedgerSchema = z.object({
  jobs: z.record(z.string(), z.object({ firstSeenAt: z.string() })),
  events: z
    .record(z.string(), z.object({ firstSeenAt: z.string() }))
    .default({}),
});

const HistoryListingsSchema = z.object({
  jobs: z.record(
    z.string(),
    z.object({
      intervals: z.array(z.object({ listedAt: z.string() })).min(1),
    }),
  ),
});

function option(name: string): string | undefined {
  return process.argv
    .find((argument) => argument.startsWith(`--${name}=`))
    ?.slice(name.length + 3);
}

function readJson<Schema extends z.ZodType>(
  path: string,
  schema: Schema,
): z.output<Schema> {
  return schema.parse(JSON.parse(readFileSync(path, "utf8")));
}

function git(...args: string[]): string {
  return execFileSync("git", args, {
    cwd: appRoot,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  });
}

/** Earliest date per key across every committed ledger version. */
function committedEvidence(): {
  jobs: Map<string, string>;
  events: Map<string, string>;
  versions: number;
} {
  const commits = git("log", "--format=%H", "--", COMMITTED_LEDGER)
    .split("\n")
    .filter(Boolean);
  const jobs = new Map<string, string>();
  const events = new Map<string, string>();
  for (const commit of commits) {
    const ledger = LooseLedgerSchema.parse(
      JSON.parse(git("show", `${commit}:./${COMMITTED_LEDGER}`)),
    );
    addEvidence(jobs, ledger.jobs);
    addEvidence(events, ledger.events);
  }
  return { jobs, events, versions: commits.length };
}

function historyEvidence(path: string): Map<string, string> {
  const history = readJson(path, HistoryListingsSchema);
  return new Map(
    Object.entries(history.jobs).map(([key, record]) => [
      key,
      record.intervals
        .map((interval) => interval.listedAt)
        .reduce((left, right) =>
          Date.parse(right) < Date.parse(left) ? right : left,
        ),
    ]),
  );
}

/** The most common first-seen times among listed jobs, with their share. */
function topFirstSeen(
  entries: Record<string, { firstSeenAt: string; removedAt: string | null }>,
): string {
  const listed = Object.values(entries).filter(
    (entry) => entry.removedAt === null,
  );
  const counts = new Map<string, number>();
  for (const entry of listed) {
    counts.set(entry.firstSeenAt, (counts.get(entry.firstSeenAt) ?? 0) + 1);
  }
  return [...counts]
    .sort((left, right) => right[1] - left[1])
    .slice(0, 3)
    .map(
      ([at, count]) =>
        `${at} ${count} (${((count / Math.max(listed.length, 1)) * 100).toFixed(1)}%)`,
    )
    .join(", ");
}

function main(): void {
  const ledgerPath = resolve(
    option("ledger") ?? join(appRoot, COMMITTED_LEDGER),
  );
  const historyOption = option("history");
  const historyPath = resolve(
    historyOption ?? join(dirname(ledgerPath), "job-history.json"),
  );
  const write = process.argv.includes("--write");
  const extra = process.argv
    .filter((argument) => argument.startsWith("--evidence="))
    .map((argument) => resolve(argument.slice("--evidence=".length)));

  const ledger = readJson(ledgerPath, FirstSeenLedgerSchema);
  const committed = committedEvidence();
  const fileJobs = new Map<string, string>();
  const fileEvents = new Map<string, string>();
  for (const path of extra) {
    const other = readJson(path, LooseLedgerSchema);
    addEvidence(fileJobs, other.jobs);
    addEvidence(fileEvents, other.events);
  }
  const hasHistory = existsSync(historyPath);
  if (!hasHistory && historyOption) {
    throw new Error(`${historyPath} does not exist`);
  }

  // Without a history file its evidence is empty and moves no date.
  const jobs = repairFirstSeen(ledger.jobs, {
    git: committed.jobs,
    files: fileJobs,
    history: hasHistory
      ? historyEvidence(historyPath)
      : new Map<string, string>(),
  });
  const events = repairFirstSeen(ledger.events, {
    git: committed.events,
    files: fileEvents,
  });
  const repaired = FirstSeenLedgerSchema.parse({
    ...ledger,
    jobs: jobs.entries,
    events: events.entries,
  });

  const byEvidence = (changes: typeof jobs.changes) => {
    const counts = new Map<string, number>();
    for (const { evidence } of changes) {
      counts.set(evidence, (counts.get(evidence) ?? 0) + 1);
    }
    return (
      [...counts].map(([name, count]) => `${count} ${name}`).join(", ") ||
      "none"
    );
  };
  console.log(`Ledger   ${ledgerPath}`);
  console.log(
    `Evidence ${committed.versions} committed ledger versions; history ${existsSync(historyPath) ? historyPath : "not found"}; ${extra.length} extra files`,
  );
  console.log(
    `jobs     ${jobs.changes.length} of ${Object.keys(ledger.jobs).length} entries move earlier (${byEvidence(jobs.changes)})`,
  );
  console.log(
    `events   ${events.changes.length} of ${Object.keys(ledger.events).length} entries move earlier (${byEvidence(events.changes)})`,
  );
  for (const change of jobs.changes.slice(0, 10)) {
    console.log(
      `  ${change.key}: ${change.before} -> ${change.after} (${change.evidence})`,
    );
  }
  console.log(`Top listed-job first-seen before: ${topFirstSeen(ledger.jobs)}`);
  console.log(
    `Top listed-job first-seen after:  ${topFirstSeen(repaired.jobs)}`,
  );

  if (!write) {
    console.log("Dry run: nothing written. Pass --write to apply.");
    return;
  }
  if (jobs.changes.length + events.changes.length === 0) {
    console.log("Nothing to repair; the ledger is unchanged.");
    return;
  }
  const backup = `${ledgerPath}.bak-${new Date().toISOString().replaceAll(/[-:.]/gu, "")}`;
  copyFileSync(ledgerPath, backup);
  atomicJsonWrite(ledgerPath, repaired);
  console.log(`Wrote ${ledgerPath}; the previous version is ${backup}`);
}

main();
