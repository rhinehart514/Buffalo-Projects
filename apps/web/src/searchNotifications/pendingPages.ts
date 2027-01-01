/**
 * The changed pages IndexNow hasn't accepted yet, kept on disk so a failed
 * or skipped run's pages go out with the next one.
 */
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

import { z } from "zod";

export const PENDING_PAGES_ENV = "SEARCH_NOTIFY_PENDING";

export interface PendingPages {
  read(): string[];
  add(urls: readonly string[]): void;
  accepted(urls: readonly string[]): void;
}

/** The name dates from when this file held Google's queue beside it. */
export function defaultPendingPagesPath(
  env: Readonly<Record<string, string | undefined>>,
): string {
  return (
    env[PENDING_PAGES_ENV]?.trim() ||
    join(
      homedir(),
      ".buffalo-projects",
      "state",
      "google-indexing-sent.jsonl.pending.json",
    )
  );
}

const PendingSchema = z.object({ indexNow: z.array(z.string()) });

export function filePendingPages(path: string): PendingPages {
  const read = () =>
    existsSync(path)
      ? PendingSchema.parse(JSON.parse(readFileSync(path, "utf8"))).indexNow
      : [];
  const write = (indexNow: string[]) => {
    mkdirSync(dirname(path), { recursive: true });
    const temporary = `${path}.${process.pid}.tmp`;
    writeFileSync(temporary, JSON.stringify({ indexNow }));
    renameSync(temporary, path);
  };
  return {
    read,
    add(urls) {
      if (urls.length > 0) {
        write([...new Set([...read(), ...urls])]);
      }
    },
    accepted(urls) {
      const done = new Set(urls);
      write(read().filter((url) => !done.has(url)));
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
    console.warn("Search pending pages: could not inspect lock age", error);
    return false;
  }
}

/**
 * One run at a time per file, so two runs never send the same pages.
 * Returns the release function, or null when another run holds the lock.
 *
 * A lock older than two hours is from a run that died. Taking it over goes
 * through a second lock, held only while one run checks staleness again and
 * replaces it, so no two runs can both take it over.
 */
export function lockPendingPages(
  pendingPath: string,
  now: number = Date.now(),
): (() => void) | null {
  const lockPath = `${pendingPath}.lock`;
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

export async function withPendingPages<T>(
  path: string,
  options: { readOnly: boolean },
  run: (pending: PendingPages) => Promise<T>,
): Promise<{ kind: "locked" } | { kind: "complete"; value: T }> {
  const release = options.readOnly ? () => undefined : lockPendingPages(path);
  if (!release) {
    return { kind: "locked" };
  }
  try {
    return { kind: "complete", value: await run(filePendingPages(path)) };
  } finally {
    release();
  }
}
