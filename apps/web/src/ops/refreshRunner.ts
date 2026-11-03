/**
 * The daily data refresh can run on a maintainer's Mac (launchd) or in a
 * Vercel Sandbox started by Vercel Cron. Both push snapshot commits to main,
 * so exactly one may own the schedule and two runs must never overlap.
 *
 * Three guards, all decided here so both runners share one rule:
 * - REFRESH_RUNNER (mac | sandbox, default mac) is the switch each side reads.
 * - The production cron records which runner owns the schedule every day.
 *   A runner that isn't the recorded owner stands down, so switching Vercel
 *   to sandbox also stops the Mac, and if the cron stops calling for two days
 *   the Mac takes over again by itself.
 * - A Firestore lease with an expiry stops overlapping runs, and a recent
 *   successful run stops a second push the same morning.
 */
import { createHash, timingSafeEqual } from "node:crypto";

export type RefreshRunner = "mac" | "sandbox";

export const LEASE_DOC = "systemState/refreshLease";
export const RUNS_COLLECTION = "refreshRuns";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
/** Longer than the slowest Mac run and the default sandbox session. */
export const DEFAULT_LEASE_TTL_MS = 90 * MINUTE;
/** A success this recent means today's refresh already happened. */
export const RECENT_SUCCESS_MS = 6 * HOUR;
/** How long the cron's record of the schedule owner stays authoritative. */
export const SCHEDULE_CLAIM_MS = 48 * HOUR;

/** Anything but an explicit "sandbox" keeps the Mac in charge. */
export function configuredRunner(
  value: string | undefined = process.env["REFRESH_RUNNER"],
): RefreshRunner {
  return value?.trim().toLowerCase() === "sandbox" ? "sandbox" : "mac";
}

export interface LeaseState {
  holder?: string | null;
  holderRunner?: RefreshRunner | null;
  acquiredAt?: string | null;
  expiresAt?: string | null;
  lastSuccessAt?: string | null;
  lastFinishedAt?: string | null;
  lastStatus?: RefreshStatus | null;
  lastRunId?: string | null;
  scheduledRunner?: RefreshRunner | null;
  scheduledAt?: string | null;
}

export type RefreshStatus = "success" | "failure";

export interface AcquireRequest {
  runId: string;
  runner: RefreshRunner;
  now: Date;
  ttlMs?: number;
  /** Manual runs skip the schedule-owner and recent-success checks. */
  force?: boolean;
}

export type AcquireDecision =
  | {
      ok: true;
      next: LeaseState;
      /** A run whose lease expired without a finish. */
      abandoned: { runId: string; runner: RefreshRunner | null } | null;
    }
  | {
      ok: false;
      reason: "busy" | "recent-success" | "other-runner";
      detail: string;
    };

const time = (value: string | null | undefined): number =>
  value ? Date.parse(value) : Number.NaN;

export function decideAcquire(
  state: LeaseState | null,
  request: AcquireRequest,
): AcquireDecision {
  const now = request.now.getTime();
  const current = state ?? {};
  if (current.holder && time(current.expiresAt) > now) {
    return {
      ok: false,
      reason: "busy",
      detail: `run ${current.holder} (${current.holderRunner ?? "unknown"}) holds the lease until ${current.expiresAt}`,
    };
  }
  if (!request.force) {
    const owner = current.scheduledRunner;
    if (
      owner &&
      owner !== request.runner &&
      now - time(current.scheduledAt) < SCHEDULE_CLAIM_MS
    ) {
      return {
        ok: false,
        reason: "other-runner",
        detail: `production schedules the refresh on ${owner} (recorded ${current.scheduledAt})`,
      };
    }
    if (now - time(current.lastSuccessAt) < RECENT_SUCCESS_MS) {
      return {
        ok: false,
        reason: "recent-success",
        detail: `run ${current.lastRunId ?? "unknown"} succeeded at ${current.lastSuccessAt}`,
      };
    }
  }
  const ttl = request.ttlMs ?? DEFAULT_LEASE_TTL_MS;
  return {
    ok: true,
    abandoned: current.holder
      ? { runId: current.holder, runner: current.holderRunner ?? null }
      : null,
    next: {
      ...current,
      holder: request.runId,
      holderRunner: request.runner,
      acquiredAt: request.now.toISOString(),
      expiresAt: new Date(now + ttl).toISOString(),
    },
  };
}

export interface ReleaseRequest {
  runId: string;
  status: RefreshStatus;
  now: Date;
  /** A --no-push run proves nothing about today's publish. */
  published?: boolean;
}

/** Only the holder can release; anyone else gets null and changes nothing. */
export function decideRelease(
  state: LeaseState | null,
  release: ReleaseRequest,
): LeaseState | null {
  if (!state || state.holder !== release.runId) {
    return null;
  }
  const at = release.now.toISOString();
  return {
    ...state,
    holder: null,
    holderRunner: null,
    acquiredAt: null,
    expiresAt: null,
    lastFinishedAt: at,
    lastStatus: release.status,
    lastRunId: release.runId,
    lastSuccessAt:
      release.status === "success" && release.published !== false
        ? at
        : (state.lastSuccessAt ?? null),
  };
}

/** One read-modify-write of the lease document. */
export interface LeaseStore {
  update<T>(
    change: (state: LeaseState | null) => { next?: LeaseState; result: T },
  ): Promise<T>;
}

export function acquireLease(
  store: LeaseStore,
  request: AcquireRequest,
): Promise<AcquireDecision> {
  return store.update<AcquireDecision>((state) => {
    const decision = decideAcquire(state, request);
    return decision.ok
      ? { next: decision.next, result: decision }
      : { result: decision };
  });
}

export function releaseLease(
  store: LeaseStore,
  release: ReleaseRequest,
): Promise<boolean> {
  return store.update<boolean>((state) => {
    const next = decideRelease(state, release);
    return next ? { next, result: true } : { result: false };
  });
}

export function recordScheduleOwner(
  store: LeaseStore,
  runner: RefreshRunner,
  now: Date,
): Promise<void> {
  return store.update((state) => ({
    next: {
      ...(state ?? {}),
      scheduledRunner: runner,
      scheduledAt: now.toISOString(),
    },
    result: undefined,
  }));
}

/** Whether a live run holds the lease, without taking it. */
export function leaseBusy(state: LeaseState | null, now: Date): boolean {
  return Boolean(state?.holder) && time(state?.expiresAt) > now.getTime();
}

export function memoryLeaseStore(
  initial: LeaseState | null = null,
): LeaseStore & {
  state: () => LeaseState | null;
} {
  let current = initial;
  let queue = Promise.resolve();
  return {
    state: () => current,
    update(change) {
      const run = queue.then(() => {
        const { next, result } = change(current ? { ...current } : null);
        if (next) {
          current = next;
        }
        return result;
      });
      queue = run.then(
        () => undefined,
        () => undefined,
      );
      return run;
    },
  };
}

export interface RefreshRunRecord {
  runId: string;
  runner: RefreshRunner;
  status: "launched" | "running" | "skipped" | RefreshStatus | "abandoned";
  startedAt?: string;
  finishedAt?: string;
  summary?: string;
  reason?: string;
  logTail?: string;
  /** Sources whose refresh failed while the run went on (jobs, events). */
  failedSources?: string[];
  /** The failed sources' own last output lines. */
  failureDetail?: string;
  /** The other source's refresh was still pushed to main. */
  publishedOthers?: boolean;
  /**
   * Unit tests failed against the day's data. They don't block publishing:
   * the code already passed them on main, so a failure here means a test
   * leans on a fact of today's snapshot. The data gates (jobs:eval and the
   * typechecks) still block.
   */
  testFailure?: string;
  sandboxName?: string;
  commandId?: string;
  callbackTokenHash?: string;
  activeCpuMs?: number;
  stoppedAt?: string;
}

export const LOG_TAIL_CHARS = 20_000;

export function tail(text: string, max = LOG_TAIL_CHARS): string {
  return text.length <= max ? text : text.slice(text.length - max);
}

export function refreshFailureAlertText(record: RefreshRunRecord): string {
  if (record.status === "success" && record.testFailure) {
    return refreshTestFailureText(record);
  }
  const failed = record.failedSources ?? [];
  const serving =
    failed.length > 0 && record.publishedOthers
      ? `The ${failed.join(" and ")} refresh failed; the other source's new snapshot was published, and ${failed.join(" and ")} keeps serving its last published snapshot.`
      : "Production keeps serving the last published snapshots.";
  return [
    `The daily data refresh ${record.runId} on ${record.runner} ended with ${record.status}.`,
    failed.length > 0 ? `Failed sources: ${failed.join(", ")}` : null,
    record.summary ? `Summary: ${record.summary}` : null,
    record.reason ? `Reason: ${record.reason}` : null,
    "",
    `${serving} The 15:00 UTC data-freshness check alerts again if they go stale.`,
    `Run record: Firestore ${RUNS_COLLECTION}/${record.runId}.`,
    record.failureDetail
      ? `\nFailed source output:\n${tail(record.failureDetail, 6_000)}`
      : null,
    record.logTail ? `\nLast log lines:\n${tail(record.logTail, 4_000)}` : null,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}

function refreshTestFailureText(record: RefreshRunRecord): string {
  return [
    `The daily data refresh ${record.runId} on ${record.runner} published, but unit tests failed on today's data.`,
    record.summary ? `Summary: ${record.summary}` : null,
    "",
    "Publishing wasn't blocked: the data gates passed, and main already passed these tests. A test leans on a fact of today's snapshot; fix it so it reads the data it needs.",
    `Run record: Firestore ${RUNS_COLLECTION}/${record.runId}.`,
    `\nFailed test output:\n${tail(record.testFailure ?? "", 6_000)}`,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}

export function hashCallbackToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Constant-time comparison of two strings of possibly different length. */
export function safeEqual(expected: string, supplied: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Vercel Cron sends `Authorization: Bearer $CRON_SECRET`. */
export function cronAuthorized(
  request: Request,
  secret: string | undefined = process.env["CRON_SECRET"],
): boolean {
  if (!secret) {
    return false;
  }
  return safeEqual(
    `Bearer ${secret}`,
    request.headers.get("Authorization") ?? "",
  );
}

export function adminEmails(
  value: string | undefined = process.env["ADMIN_EMAILS"],
): string[] {
  return (value ?? "")
    .split(",")
    .map((email) => email.trim())
    .filter(Boolean);
}
