#!/usr/bin/env tsx
/**
 * Run bookkeeping for scripts/refresh-data.sh.
 *
 *   pnpm refresh:run acquire --runner=mac --run-id=<id> [--force]
 *     exit 0: this run holds the lease; exit 3: stand down (another run holds
 *     the lease, or today's refresh already succeeded)
 *   pnpm refresh:run finish --runner=... --run-id=<id> --status=success|failure
 *       [--summary=<text>] [--log=<file>] [--unpublished]
 *       [--failed-sources=jobs,events --failure-detail=<file> [--published-others]]
 *       [--test-failure=<file>]
 *     releases the lease, writes refreshRuns/<id>, and emails ADMIN_EMAILS on
 *     failure; --unpublished (a --no-push run) doesn't count as today's
 *     success; the failed-source flags name a source that failed while the
 *     other one was still refreshed (and, with --published-others, pushed);
 *     --test-failure names unit-test output from a run that still published,
 *     which emails ADMIN_EMAILS even though the run succeeded
 *
 * Without FIREBASE_SERVICE_ACCOUNT_BASE64 both commands do nothing, so a Mac
 * without Firestore credentials still refreshes, without the shared lease.
 */
import { existsSync, readFileSync } from "node:fs";

import {
  acquireLease,
  releaseLease,
  tail,
  type RefreshRunner,
  type RefreshRunRecord,
  type RefreshStatus,
} from "../src/ops/refreshRunner";

const STAND_DOWN = 3;

function flag(name: string): string | undefined {
  const prefix = `--${name}=`;
  return process.argv
    .find((arg) => arg.startsWith(prefix))
    ?.slice(prefix.length);
}

function runnerFlag(): RefreshRunner {
  const value = flag("runner");
  if (value !== "mac") {
    console.error("--runner must be mac");
    process.exit(2);
  }
  return value;
}

async function stores() {
  const { isFirebaseAdminConfigured } =
    await import("../src/services/firebaseAdmin");
  if (!isFirebaseAdminConfigured()) return null;
  const { refreshStores, sendRefreshAlert } =
    await import("../src/ops/refreshRunnerStore");
  return { ...(await refreshStores()), sendRefreshAlert };
}

async function acquire(): Promise<number> {
  const runner = runnerFlag();
  const runId = flag("run-id") ?? "";
  if (!runId) throw new Error("--run-id is required");
  const s = await stores();
  if (!s) {
    console.warn("No Firestore credentials: running without the shared lease.");
    return 0;
  }
  const now = new Date();
  const decision = await acquireLease(s.lease, {
    runId,
    runner,
    now,
    force: process.argv.includes("--force"),
  });
  if (!decision.ok) {
    console.log(`Standing down (${decision.reason}): ${decision.detail}`);
    await s.runs.save({
      runId,
      runner,
      status: "skipped",
      startedAt: now.toISOString(),
      reason: `${decision.reason}: ${decision.detail}`,
    });
    return STAND_DOWN;
  }
  if (decision.abandoned) {
    const lost: RefreshRunRecord = {
      runId: decision.abandoned.runId,
      runner: decision.abandoned.runner ?? runner,
      status: "abandoned",
      reason: `Its lease expired without a finish; ${runId} took over.`,
    };
    console.warn(`Previous run ${lost.runId} never finished.`);
    await s.runs.save({
      runId: lost.runId,
      status: lost.status,
      reason: lost.reason,
    });
    await s.sendRefreshAlert(lost);
  }
  await s.runs.save({
    runId,
    runner,
    status: "running",
    startedAt: now.toISOString(),
  });
  console.log(`Lease held by ${runId} until ${decision.next.expiresAt}.`);
  return 0;
}

async function finish(): Promise<number> {
  const runner = runnerFlag();
  const runId = flag("run-id") ?? "";
  const statusFlag = flag("status");
  if (!runId || (statusFlag !== "success" && statusFlag !== "failure")) {
    throw new Error("--run-id and --status=success|failure are required");
  }
  const status: RefreshStatus = statusFlag;
  const s = await stores();
  if (!s) return 0;
  const logFile = flag("log");
  const record: RefreshRunRecord = {
    runId,
    runner,
    status,
    finishedAt: new Date().toISOString(),
  };
  const summary = flag("summary");
  if (summary) record.summary = summary;
  if (logFile && existsSync(logFile))
    record.logTail = tail(readFileSync(logFile, "utf8"));
  const failedSources = (flag("failed-sources") ?? "")
    .split(",")
    .map((source) => source.trim())
    .filter(Boolean);
  if (failedSources.length > 0) {
    record.failedSources = failedSources;
    record.publishedOthers = process.argv.includes("--published-others");
    const detailFile = flag("failure-detail");
    if (detailFile && existsSync(detailFile))
      record.failureDetail = tail(readFileSync(detailFile, "utf8"), 8_000);
  }
  const testFailureFile = flag("test-failure");
  if (testFailureFile && existsSync(testFailureFile))
    record.testFailure = tail(readFileSync(testFailureFile, "utf8"), 8_000);
  const released = await releaseLease(s.lease, {
    runId,
    status,
    now: new Date(),
    published: !process.argv.includes("--unpublished"),
  });
  if (!released) console.warn(`${runId} no longer held the lease.`);
  await s.runs.save(record);
  if (status === "failure" || record.testFailure)
    await s.sendRefreshAlert(record);
  return 0;
}

const command = process.argv[2];
const run =
  command === "acquire" ? acquire : command === "finish" ? finish : null;
if (!run) {
  console.error(
    "Usage: refresh-run.ts acquire|finish --runner=mac --run-id=<id>",
  );
  process.exit(2);
}
try {
  process.exit(await run());
} catch (error) {
  console.error(error);
  process.exit(1);
}
