/**
 * A persisted log of what the Google Indexing API has accepted, so each daily
 * run spends its quota on pages Google has never been told about instead of
 * re-sending the same newest ones.
 *
 * Every run reserves part of the quota for the refresh's own changes
 * (closed jobs first), then works through the backlog of never-sent job
 * pages in URL-hash order. Hash order spreads the backlog across posting
 * dates and employers, so sent and not-yet-sent pages can be compared
 * without the newest jobs all landing on one side.
 */
import { createHash } from "node:crypto";
import {
  appendFileSync,
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
  renameSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

import { z } from "zod";

import {
  type GoogleNotification,
  type GoogleNotificationType,
} from "./notificationContract";
import { GoogleNotificationSchema } from "./notificationContract";
import { GOOGLE_DAILY_PUBLISH_LIMIT } from "./policy";

export const SENT_LOG_ENV = "SEARCH_NOTIFY_SENT_LOG";

/** Of the daily quota, how much the refresh's own changes may claim first. */
export const GOOGLE_CHANGE_RESERVE = 50;

const SentEntrySchema = z.object({
  url: z.string(),
  type: z.enum(["URL_UPDATED", "URL_DELETED"]),
  sentAt: z.string(),
  postedAt: z.string().nullable().optional(),
  /** Why it was sent: "backlog" pages form the comparable cohort. */
  reason: z.string().optional(),
});
export type SentEntry = z.infer<typeof SentEntrySchema>;

export interface SentLog {
  read(): SentEntry[];
  append(entries: readonly SentEntry[]): void;
  pendingGoogle?(): GoogleNotification[];
  stageGoogle?(notifications: readonly GoogleNotification[]): void;
  acknowledgeGoogle?(url: string): void;
  pendingIndexNow?(): string[];
  stageIndexNow?(urls: readonly string[]): void;
  acknowledgeIndexNow?(urls: readonly string[]): void;
}

export function defaultSentLogPath(
  env: Readonly<Record<string, string | undefined>>,
): string {
  return (
    env[SENT_LOG_ENV]?.trim() ||
    join(homedir(), ".buffalo-projects", "state", "google-indexing-sent.jsonl")
  );
}

const PendingNotificationsSchema = z.object({
  google: z.array(GoogleNotificationSchema),
  indexNow: z.array(z.string()),
});

/** One JSON entry per line. Unreadable lines are skipped, not fatal. */
export function fileSentLog(path: string): SentLog {
  const pendingPath = `${path}.pending.json`;
  const readPending = () =>
    existsSync(pendingPath)
      ? PendingNotificationsSchema.parse(
          JSON.parse(readFileSync(pendingPath, "utf8")),
        )
      : { google: [], indexNow: [] };
  const writePending = (
    pending: z.infer<typeof PendingNotificationsSchema>,
  ) => {
    mkdirSync(dirname(path), { recursive: true });
    const temporary = `${pendingPath}.${process.pid}.tmp`;
    writeFileSync(temporary, JSON.stringify(pending));
    renameSync(temporary, pendingPath);
  };
  return {
    pendingGoogle: () => readPending().google,
    stageGoogle(notifications) {
      if (!notifications.length) {
        return;
      }
      const pending = readPending();
      const google = new Map(
        [...pending.google, ...notifications].map((item) => [item.url, item]),
      );
      writePending({ ...pending, google: [...google.values()] });
    },
    acknowledgeGoogle(url) {
      const pending = readPending();
      writePending({
        ...pending,
        google: pending.google.filter((item) => item.url !== url),
      });
    },
    pendingIndexNow: () => readPending().indexNow,
    stageIndexNow(urls) {
      if (!urls.length) {
        return;
      }
      const pending = readPending();
      writePending({
        ...pending,
        indexNow: [...new Set([...pending.indexNow, ...urls])],
      });
    },
    acknowledgeIndexNow(urls) {
      const pending = readPending();
      const accepted = new Set(urls);
      writePending({
        ...pending,
        indexNow: pending.indexNow.filter((url) => !accepted.has(url)),
      });
    },
    read() {
      if (!existsSync(path)) {
        return [];
      }
      return readFileSync(path, "utf8")
        .split("\n")
        .flatMap((line, index) => {
          if (!line.trim()) {
            return [];
          }
          try {
            const parsed = SentEntrySchema.safeParse(JSON.parse(line));
            if (parsed.success) {
              return [parsed.data];
            }
            console.warn(
              `Search sent log: ignored invalid entry at ${path}:${index + 1}`,
            );
            return [];
          } catch {
            console.warn(
              `Search sent log: ignored malformed entry at ${path}:${index + 1}`,
            );
            return [];
          }
        });
    },
    append(entries) {
      if (entries.length === 0) {
        return;
      }
      mkdirSync(dirname(path), { recursive: true });
      appendFileSync(
        path,
        entries.map((entry) => `${JSON.stringify(entry)}\n`).join(""),
      );
    },
  };
}

/** Older than this, a lock is from a run that died, not one in progress. */
const STALE_LOCK_MS = 2 * 60 * 60 * 1000;

function createExclusive(path: string): boolean {
  try {
    closeSync(openSync(path, "wx"));
    return true;
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "EEXIST") {
      return false;
    }
    throw error;
  }
}

function isStale(path: string, now: number): boolean {
  try {
    return now - statSync(path).mtimeMs > STALE_LOCK_MS;
  } catch (error) {
    console.warn("Search sent log: could not inspect lock age", error);
    return false;
  }
}

/**
 * One run at a time per sent log, so two runs never pick the same pages.
 * Returns the release function, or null when another run holds the lock.
 *
 * A lock older than two hours is from a run that died. Taking it over goes
 * through a second lock, held only while one run checks staleness again and
 * replaces it, so no two runs can both take it over.
 */
export function lockSentLog(
  logPath: string,
  now: number = Date.now(),
): (() => void) | null {
  const lockPath = `${logPath}.lock`;
  mkdirSync(dirname(lockPath), { recursive: true });
  const release = () => rmSync(lockPath, { force: true });
  if (createExclusive(lockPath)) {
    return release;
  }
  const reclaimPath = `${lockPath}.reclaim`;
  if (!isStale(lockPath, now) || !createExclusive(reclaimPath)) {
    return null;
  }
  try {
    if (!isStale(lockPath, now)) {
      return null;
    }
    rmSync(lockPath, { force: true });
    return createExclusive(lockPath) ? release : null;
  } finally {
    rmSync(reclaimPath, { force: true });
  }
}

export function lastSentTypes(
  entries: readonly SentEntry[],
): Map<string, GoogleNotificationType> {
  const last = new Map<string, GoogleNotificationType>();
  for (const entry of entries) {
    last.set(entry.url, entry.type);
  }
  return last;
}

export function urlHash(url: string): string {
  return createHash("sha256").update(url).digest("hex");
}

export interface GoogleBatch {
  notifications: GoogleNotification[];
  deferred: GoogleNotification[];
  /** Never-sent job pages left after this batch. */
  backlogRemaining: number;
}

/** Google's quota day runs midnight to midnight Pacific time. */
function quotaDay(iso: string | Date): string {
  return new Date(iso).toLocaleDateString("en-CA", {
    timeZone: "America/Los_Angeles",
  });
}

export interface GoogleBatchInput {
  /** The refresh's own changes: new, changed and removed job pages. */
  changes: readonly GoogleNotification[];
  /** Every current job page with JobPosting data. */
  eligible: readonly GoogleNotification[];
  /** Every current indexable job page URL, with or without JobPosting. */
  indexable: ReadonlySet<string>;
  sent: readonly SentEntry[];
}

/**
 * The batch to publish today.
 *
 * 1. Up to `reserve` of the refresh's changes and of pending deletions
 *    (pages Google was told exist that are no longer indexable at all),
 *    deletions first, then pages Google does not hold as live (newest
 *    posting first), then re-sends of changed pages.
 * 2. Never-sent job pages in URL-hash order, up to the limit.
 * 3. Any quota left goes to the remaining changes.
 *
 * The limit is what is left of today's quota after earlier runs. Deletions
 * and never-sent pages are derived from the log, so whatever is deferred
 * comes back on the next run. Delivery's pending queue retains changed
 * pages until accepted, even after they leave the diff.
 */
export function scheduleGoogleBatch(
  { changes, eligible, indexable, sent }: GoogleBatchInput,
  options: { limit?: number; reserve?: number; now?: Date } = {},
): GoogleBatch {
  const today = quotaDay(options.now ?? new Date());
  const usedToday = sent.filter(
    (entry) => quotaDay(entry.sentAt) === today,
  ).length;
  const limit = Math.max(
    0,
    (options.limit ?? GOOGLE_DAILY_PUBLISH_LIMIT) - usedToday,
  );
  const reserve = Math.min(options.reserve ?? GOOGLE_CHANGE_RESERVE, limit);
  const last = lastSentTypes(sent);

  // A page that is still indexable without JobPosting data is not gone:
  // Google only accepts a removal for a 404, 410 or noindex page.
  const pendingDeletions: GoogleNotification[] = [...last]
    .filter(([url, type]) => type === "URL_UPDATED" && !indexable.has(url))
    .map(([url]) => ({
      url,
      type: "URL_DELETED",
      reason: "gone",
      postedAt: null,
    }));

  const seen = new Set<string>();
  const isDeletion = (item: GoogleNotification) => item.type === "URL_DELETED";
  // Of the pages to announce, one Google does not hold as live (never sent,
  // or last told it was gone) comes before a re-send of a page it already
  // has, newest posting first: the quota is a tenth of the queue, so a
  // changed page must not hold a new one out of the index.
  const updates = changes
    .filter((item) => !isDeletion(item))
    .map((item, index) => ({ item, index }))
    .sort(
      (left, right) =>
        Number(last.get(left.item.url) === "URL_UPDATED") -
          Number(last.get(right.item.url) === "URL_UPDATED") ||
        (right.item.postedAt ?? "").localeCompare(left.item.postedAt ?? "") ||
        left.index - right.index,
    )
    .map(({ item }) => item);
  const priority = [
    ...changes.filter(isDeletion),
    ...pendingDeletions,
    ...updates,
  ].filter((item) => {
    const key = `${item.type} ${item.url}`;
    const previous = last.get(item.url);
    // Google already has it: a repeat deletion, or a "new" page already sent.
    if (
      seen.has(key) ||
      (isDeletion(item) && previous === "URL_DELETED") ||
      (item.reason === "new" && previous === "URL_UPDATED")
    ) {
      return false;
    }
    seen.add(key);
    return true;
  });

  // New pages in the day's diff go out with the changes; the backlog is
  // every other job page Google has not been told about.
  const backlog = eligible
    .filter(
      (page) =>
        last.get(page.url) !== "URL_UPDATED" &&
        !seen.has(`URL_UPDATED ${page.url}`),
    )
    .sort((left, right) => urlHash(left.url).localeCompare(urlHash(right.url)));

  const first = priority.slice(0, reserve);
  const fromBacklog = backlog.slice(0, limit - first.length);
  const rest = priority
    .slice(reserve)
    .slice(0, limit - first.length - fromBacklog.length);
  const notifications = [...first, ...fromBacklog, ...rest];
  const chosen = new Set(notifications);
  return {
    notifications,
    deferred: [...priority, ...backlog].filter((item) => !chosen.has(item)),
    backlogRemaining: backlog.length - fromBacklog.length,
  };
}

export async function withSentLogTransaction<T>(
  path: string,
  options: { readOnly: boolean },
  run: (log: SentLog) => Promise<T>,
): Promise<{ kind: "locked" } | { kind: "complete"; value: T }> {
  const release = options.readOnly ? () => undefined : lockSentLog(path);
  if (!release) {
    return { kind: "locked" };
  }
  try {
    return { kind: "complete", value: await run(fileSentLog(path)) };
  } finally {
    release();
  }
}
