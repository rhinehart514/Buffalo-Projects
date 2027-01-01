#!/usr/bin/env tsx
import { bundledSnapshotFile } from "../src/data/bundledSnapshots";
import { FirstSeenLedgerSchema } from "../src/changes/firstSeen";
/**
 * Tells search engines which public pages changed between two published
 * states, so new and closed job pages do not wait for a sitemap crawl.
 * Run it after the refreshed snapshot is live; the refresh does.
 *
 *   pnpm search:notify                 compare the working tree with the
 *                                      previous committed jobs snapshot
 *   pnpm search:notify --base=<ref>    compare with the data at any commit
 *   pnpm search:notify --base-dir=<d>  compare with the files in a directory
 *                                      (the store version the refresh
 *                                      replaced, in storage mode)
 *   pnpm search:notify --backfill      announce every current page once
 *   pnpm search:notify --dry-run       print what would be sent; send nothing
 *
 * IndexNow (Bing, Yandex and others) needs INDEXNOW_KEY, also set in the
 * deployment so /indexnow-key.txt serves it; without it nothing is sent.
 * Google is never told: it reads the short sitemap (src/lib/googlePages.ts).
 * A failed notification is logged and its pages wait in SEARCH_NOTIFY_PENDING
 * for the next run; the exit code is 0 unless the data could not be read.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { z } from "zod";

import { parseJobsSnapshot } from "../src/jobs/history/jobChanges";
import { EventsArtifactSchema } from "../src/events/schema";
import { JobDescriptionsSchema } from "../src/jobs/descriptionsSchema";
import { notifySearchEngines } from "../src/searchNotifications/notify";

import {
  defaultPendingPagesPath,
  withPendingPages,
} from "../src/searchNotifications/pendingPages";
import {
  EMPTY_SITE_STATE,
  planSearchNotifications,
  type PublishedSiteState,
} from "../src/searchNotifications/plan";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const JOBS_PATH = bundledSnapshotFile("jobs");
const DESCRIPTIONS_PATH = bundledSnapshotFile("descriptions");
const EVENTS_PATH = bundledSnapshotFile("events");

function git(...args: string[]): string {
  return execFileSync("git", args, {
    cwd: appRoot,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  });
}

/** A file's text, or null when it does not exist in that state. */
type Read = (path: string) => string | null;

const readWorking: Read = (path) => {
  const file = join(appRoot, path);
  return existsSync(file) ? readFileSync(file, "utf8") : null;
};

function readDirectory(dir: string): Read {
  return (path) => {
    const file = join(dir, basename(path));
    return existsSync(file) ? readFileSync(file, "utf8") : null;
  };
}

function readCommitted(ref: string): Read {
  return (path) =>
    git("ls-tree", "--name-only", ref, "--", path).trim() === ""
      ? null
      : git("show", `${ref}:./${path}`);
}

const JsonTextSchema = z
  .string()
  .transform((text) => z.json().parse(JSON.parse(text)));

/**
 * A missing descriptions or events file (an old commit) reads as empty, but
 * a present file that fails to parse stops the run: treating it as empty
 * would announce every job page as deleted.
 */
function siteState(read: Read): PublishedSiteState {
  const jobs = parseJobsSnapshot(JsonTextSchema.parse(read(JOBS_PATH)));
  const descriptionsText = read(DESCRIPTIONS_PATH);
  const eventsText = read(EVENTS_PATH);
  const firstSeenText = read(bundledSnapshotFile("firstSeen"));
  const firstSeen =
    firstSeenText === null
      ? {}
      : FirstSeenLedgerSchema.parse(JsonTextSchema.parse(firstSeenText)).events;
  const descriptions =
    descriptionsText === null
      ? []
      : JobDescriptionsSchema.parse(JsonTextSchema.parse(descriptionsText))
          .descriptions;
  return {
    jobs: {
      ...jobs,
      descriptions: new Map(descriptions.map(({ id, text }) => [id, text])),
    },
    events:
      eventsText === null
        ? null
        : {
            ...EventsArtifactSchema.parse(JsonTextSchema.parse(eventsText)),
            firstSeen,
          },
  };
}

/**
 * The published state before the working tree's: HEAD when the snapshot has
 * uncommitted changes, otherwise the commit before the snapshot last changed.
 */
function defaultBase(): string {
  const dirty = git("status", "--porcelain", "--", JOBS_PATH).trim() !== "";
  if (dirty) {
    return "HEAD";
  }
  const last = git("log", "-1", "--format=%H", "HEAD", "--", JOBS_PATH).trim();
  return `${last}~1`;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const backfill = args.includes("--backfill");
  const baseArgument = args
    .find((argument) => argument.startsWith("--base="))
    ?.slice("--base=".length);
  const baseDir = args
    .find((argument) => argument.startsWith("--base-dir="))
    ?.slice("--base-dir=".length);
  const unknown = args.filter(
    (argument) =>
      argument !== "--dry-run" &&
      argument !== "--backfill" &&
      !argument.startsWith("--base=") &&
      !argument.startsWith("--base-dir="),
  );
  if (unknown.length > 0) {
    console.error(`Unknown argument: ${unknown.join(" ")}`);
    process.exitCode = 2;
    return;
  }

  if (baseDir !== undefined && (baseArgument !== undefined || backfill)) {
    console.error("--base-dir cannot be combined with --base or --backfill");
    process.exitCode = 2;
    return;
  }
  const base = backfill
    ? null
    : baseDir !== undefined
      ? `dir:${baseDir}`
      : (baseArgument ?? defaultBase());
  const before =
    baseDir !== undefined
      ? siteState(readDirectory(baseDir))
      : base
        ? siteState(readCommitted(base))
        : EMPTY_SITE_STATE;
  const after = siteState(readWorking);
  const plan = planSearchNotifications(before, after);
  const pendingPath = defaultPendingPagesPath(process.env);

  console.log(
    `search notifications: ${base ? `base ${base} (${before.jobs.generatedAt})` : "backfill"} -> working tree (${after.jobs.generatedAt})`,
  );
  console.log(
    `indexable job pages ${plan.counts.indexableJobsBefore} -> ${plan.counts.indexableJobsAfter}; indexnow: ${plan.indexNow.length} URLs`,
  );

  const transaction = await withPendingPages(
    pendingPath,
    { readOnly: dryRun },
    async (pending) => {
      await notifySearchEngines(
        plan,
        { dryRun },
        {
          env: process.env,
          fetch: (url, init) =>
            fetch(url, { ...init, signal: AbortSignal.timeout(30_000) }),
          fetchKeyFile: (url) =>
            fetch(url, {
              cache: "no-store",
              signal: AbortSignal.timeout(15_000),
            }),
          log: (line) => console.log(line),
          pending,
        },
      );
    },
  );
  if (transaction.kind === "locked") {
    console.log(
      `search notifications: another run holds ${pendingPath}.lock; skipping`,
    );
  }
}

await main();
