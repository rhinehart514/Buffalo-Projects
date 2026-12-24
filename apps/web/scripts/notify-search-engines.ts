#!/usr/bin/env tsx
import { bundledSnapshotFile } from "../src/data/bundledSnapshots";
import { type GoogleNotification } from "../src/searchNotifications/notificationContract";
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
 *   pnpm search:notify --cohort        print every current job page as CSV
 *                                      (url, employer, posted week, sent,
 *                                      sentAt) for comparing index rates of
 *                                      sent and not-yet-sent pages; sends
 *                                      nothing
 *
 * Google (Indexing API, job pages with JobPosting data only, default 200 per
 * Pacific calendar day) needs GOOGLE_INDEXING_SERVICE_ACCOUNT_BASE64.
 * Accepted notifications are logged to SEARCH_NOTIFY_SENT_LOG (default
 * ~/.buffalo-projects/state/google-indexing-sent.jsonl), so each daily run
 * keeps about 50 for the refresh's changes and closed jobs and spends the
 * rest on job pages Google has never been sent, in URL-hash order.
 * GOOGLE_INDEXING_DAILY_LIMIT overrides the 200-a-day quota once Google
 * raises it. IndexNow (Bing, Yandex
 * and others) needs INDEXNOW_KEY, also set in the deployment so
 * /indexnow-key.txt serves it. Without either, that engine is skipped. A
 * failed notification is logged; the exit code is 0 unless the data could
 * not be read.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { z } from "zod";

import { parseJobsSnapshot } from "../src/jobs/history/jobChanges";
import { EventsArtifactSchema } from "../src/events/schema";
import { employerName, jobPath } from "../src/jobs/publicPresentation";
import { JobDescriptionsSchema } from "../src/jobs/descriptionsSchema";
import { notifySearchEngines } from "../src/searchNotifications/notify";

import {
  defaultSentLogPath,
  fileSentLog,
  withSentLogTransaction,
  type SentEntry,
} from "../src/searchNotifications/sentLog";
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

/** Monday of the posting's week, so cohorts compare like with like. */
function postedWeek(postedAt: string | null): string {
  if (!postedAt) {
    return "";
  }
  const day = new Date(`${postedAt.slice(0, 10)}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
  return day.toISOString().slice(0, 10);
}

function csvField(value: string): string {
  return /[",\n]/u.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

function printCohort(
  eligible: readonly GoogleNotification[],
  after: PublishedSiteState,
  sent: readonly SentEntry[],
): void {
  const employers = new Map(
    after.jobs.jobs.map((job) => [jobPath(job), employerName(job)]),
  );
  const firstSent = new Map<string, SentEntry>();
  for (const entry of sent) {
    if (entry.type === "URL_UPDATED" && !firstSent.has(entry.url)) {
      firstSent.set(entry.url, entry);
    }
  }
  console.log("url,employer,posted_week,sent,sent_at,sent_reason");
  for (const page of eligible) {
    const path = new URL(page.url).pathname;
    const entry = firstSent.get(page.url);
    console.log(
      [
        page.url,
        employers.get(path) ?? "",
        postedWeek(page.postedAt),
        entry ? "yes" : "no",
        entry?.sentAt ?? "",
        entry?.reason ?? "",
      ]
        .map(csvField)
        .join(","),
    );
  }
}

/** A raised Indexing API quota, or undefined for Google's default. */
function dailyLimit(value: string | undefined): number | undefined {
  const limit = Number(value);
  return Number.isInteger(limit) && limit > 0 ? limit : undefined;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const cohort = args.includes("--cohort");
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
      argument !== "--cohort" &&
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
  const diff = planSearchNotifications(before, after);
  // With the sent log, a backfill is the backlog alone, in URL-hash order;
  // treating every page as new would send the newest ones first every time.
  const plan = backfill
    ? { ...diff, google: { ...diff.google, notifications: [], deferred: [] } }
    : diff;
  const sentLogPath = defaultSentLogPath(process.env);
  const sentLog = fileSentLog(sentLogPath);

  if (cohort) {
    printCohort(plan.google.eligible, after, sentLog.read());
    return;
  }

  console.log(
    `search notifications: ${base ? `base ${base} (${before.jobs.generatedAt})` : "backfill"} -> working tree (${after.jobs.generatedAt})`,
  );
  console.log(
    `job pages with JobPosting data ${plan.counts.googleEligibleBefore} -> ${plan.counts.googleEligibleAfter}; indexable job pages ${plan.counts.indexableJobsBefore} -> ${plan.counts.indexableJobsAfter}`,
  );
  const byType = (type: string) =>
    plan.google.notifications.filter((item) => item.type === type).length;
  console.log(
    `google: ${byType("URL_UPDATED")} URL_UPDATED, ${byType("URL_DELETED")} URL_DELETED, ${plan.google.deferred.length} deferred; indexnow: ${plan.indexNow.length} URLs`,
  );

  const transaction = await withSentLogTransaction(
    sentLogPath,
    { readOnly: dryRun },
    async (sentLog) => {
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
          sentLog,
          googleDailyLimit: dailyLimit(
            process.env["GOOGLE_INDEXING_DAILY_LIMIT"],
          ),
        },
      );
    },
  );
  if (transaction.kind === "locked") {
    console.log(
      `search notifications: another run holds ${sentLogPath}.lock; skipping`,
    );
  }
}

await main();
