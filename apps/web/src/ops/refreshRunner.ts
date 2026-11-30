/**
 * The daily data refresh runs on a maintainer's Mac (launchd). A Firestore
 * lease with an expiry stops two runs from overlapping, and a recent
 * successful run stops a second publish the same morning.
 */

/** Where a run ran, recorded on the lease and on each run record. */
export type RefreshRunner = "mac";

export const LEASE_DOC = "systemState/refreshLease";
export const RUNS_COLLECTION = "refreshRuns";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
/** Longer than the slowest run. */
export const DEFAULT_LEASE_TTL_MS = 90 * MINUTE;
/** A success this recent means today's refresh already happened. */
export const RECENT_SUCCESS_MS = 6 * HOUR;

export interface LeaseState {
  holder?: string | null;
  holderRunner?: RefreshRunner | null;
  acquiredAt?: string | null;
  expiresAt?: string | null;
  lastSuccessAt?: string | null;
  lastFinishedAt?: string | null;
  lastStatus?: RefreshStatus | null;
  lastRunId?: string | null;
}

export type RefreshStatus = "success" | "failure";

export interface AcquireRequest {
  runId: string;
  runner: RefreshRunner;
  now: Date;
  /** Manual runs skip the recent-success check. */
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
      reason: "busy" | "recent-success";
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
  if (!request.force && now - time(current.lastSuccessAt) < RECENT_SUCCESS_MS) {
    return {
      ok: false,
      reason: "recent-success",
      detail: `run ${current.lastRunId ?? "unknown"} succeeded at ${current.lastSuccessAt}`,
    };
  }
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
      expiresAt: new Date(now + DEFAULT_LEASE_TTL_MS).toISOString(),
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

/** Atomically read and update the lease so concurrent runners cannot both acquire it. */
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
  status: "running" | "skipped" | RefreshStatus | "abandoned";
  startedAt?: string;
  finishedAt?: string;
  summary?: string;
  reason?: string;
  logTail?: string;
  /** Sources whose refresh failed while the run went on (jobs, events). */
  failedSources?: string[];
  /** The failed sources' own last output lines. */
  failureDetail?: string;
  /** The healthy source's refresh was still published. */
  publishedOthers?: boolean;
  /**
   * Unit tests failed against the day's data. They don't block publishing:
   * the code already passed them on main, so a failure here means a test
   * leans on a fact of today's snapshot. The data gates (jobs:eval and the
   * typechecks) still block.
   */
  testFailure?: string;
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
