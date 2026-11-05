/**
 * Request handlers behind /api/cron/refresh and /api/cron/refresh/complete.
 * The route files pass in the real Firestore, Sandbox and mail wiring; tests
 * pass in memory versions.
 */
import { randomBytes } from "node:crypto";

import { z } from "zod";

import {
  configuredRunner,
  hashCallbackToken,
  leaseBusy,
  recordScheduleOwner,
  type RefreshRunRecord,
} from "./refreshRunner";
import type { RefreshStores } from "./refreshRunnerStore";
import {
  sandboxPlan,
  type LaunchedSandbox,
  type SandboxPlan,
} from "./refreshSandbox";

import { readJsonBody } from "@/lib/http/body";
import { cronAuthorized, safeEqual } from "@/lib/http/cronAuth";
import { buildJson } from "@/lib/http/response";

export interface RefreshCronDependencies {
  env: Record<string, string | undefined>;
  now: () => Date;
  stores: () => Promise<RefreshStores>;
  launch: (plan: SandboxPlan) => Promise<LaunchedSandbox>;
  alert: (record: RefreshRunRecord) => Promise<boolean>;
}

function newRunId(now: Date): string {
  const stamp = now
    .toISOString()
    .slice(0, 16)
    .replace(/[-:]/g, "")
    .replace("T", "-");
  return `refresh-${stamp}-${randomBytes(3).toString("hex")}`;
}

function callbackUrl(
  request: Request,
  env: RefreshCronDependencies["env"],
): string {
  const host = env["VERCEL_PROJECT_PRODUCTION_URL"];
  const origin = host ? `https://${host}` : new URL(request.url).origin;
  return `${origin}/api/cron/refresh/complete`;
}

/**
 * Vercel Cron calls this daily. It records which runner owns the schedule;
 * with REFRESH_RUNNER=sandbox it also starts the refresh in a Vercel Sandbox
 * and returns while the job runs.
 */
export async function handleRefreshCron(
  request: Request,
  deps: RefreshCronDependencies,
): Promise<Response> {
  if (!cronAuthorized(request, deps.env["CRON_SECRET"])) {
    return buildJson({ error: "Unauthorized" }, 401);
  }
  const now = deps.now();
  const runner = configuredRunner(deps.env["REFRESH_RUNNER"]);
  let stores: RefreshStores;
  try {
    stores = await deps.stores();
    await recordScheduleOwner(stores.lease, runner, now);
  } catch (error) {
    console.error(
      "Refresh runner: schedule owner could not be recorded",
      error,
    );
    return buildJson({ error: "Run state unavailable" }, 503);
  }
  if (runner !== "sandbox") {
    return buildJson({ runner, launched: false });
  }
  if (leaseBusy(await stores.peekLease(), now)) {
    return buildJson({ runner, launched: false, reason: "busy" });
  }

  const runId = newRunId(now);
  const token = randomBytes(32).toString("hex");
  const plan = sandboxPlan({
    env: deps.env,
    runId,
    callbackUrl: callbackUrl(request, deps.env),
    callbackToken: token,
  });
  const record: RefreshRunRecord = {
    runId,
    runner,
    status: "launched",
    startedAt: now.toISOString(),
    callbackTokenHash: hashCallbackToken(token),
  };
  if (plan.missing.length > 0) {
    const failed: RefreshRunRecord = {
      ...record,
      status: "failure",
      finishedAt: now.toISOString(),
      reason: `Missing environment variables: ${plan.missing.join(", ")}`,
    };
    await stores.runs.save(failed);
    await deps.alert(failed);
    return buildJson(
      { runner, launched: false, runId, error: "Not configured" },
      503,
    );
  }

  try {
    await stores.runs.save(record);
    const launched = await deps.launch(plan);
    await stores.runs.save({ runId, ...launched });
    return buildJson({ runner, launched: true, runId, ...launched }, 202);
  } catch (error) {
    console.error("Refresh runner: sandbox launch failed", error);
    const failed: RefreshRunRecord = {
      ...record,
      status: "failure",
      finishedAt: deps.now().toISOString(),
      reason: `Sandbox launch failed: ${error instanceof Error ? error.message : String(error)}`,
    };
    await stores.runs
      .save(failed)
      .catch((saveError) =>
        console.error(
          "Refresh runner: could not persist launch failure",
          saveError,
        ),
      );
    await deps.alert(failed);
    return buildJson(
      { runner, launched: false, runId, error: "Launch failed" },
      502,
    );
  }
}

export interface RefreshCompleteDependencies {
  /** The clock for the stop record; the system clock when omitted. */
  now?: () => Date;
  stores: () => Promise<Pick<RefreshStores, "runs">>;
  stop: (sandboxName: string) => Promise<{ activeCpuMs: number | null }>;
  /** Runs work after the response is sent (Next.js `after`). */
  later: (task: () => Promise<void>) => void;
}

const CompleteBody = z.object({
  runId: z.string().regex(/^refresh-[0-9a-z-]{1,64}$/),
  token: z.string().min(1).max(256),
});

/**
 * The sandbox job calls this as its last step with the one-time token the
 * launching cron gave it. The job has already written its run record and any
 * alert; this only stops the VM so it isn't billed until its timeout.
 */
export async function handleRefreshComplete(
  request: Request,
  deps: RefreshCompleteDependencies,
): Promise<Response> {
  const parsed = CompleteBody.safeParse(
    await readJsonBody(request).catch(() => null),
  );
  if (!parsed.success) {
    return buildJson({ error: "Unauthorized" }, 401);
  }
  const { runId, token } = parsed.data;
  const stores = await deps.stores();
  const record = await stores.runs.get(runId);
  if (
    !record?.callbackTokenHash ||
    !safeEqual(record.callbackTokenHash, hashCallbackToken(token))
  ) {
    return buildJson({ error: "Unauthorized" }, 401);
  }
  const sandboxName = record.stoppedAt ? undefined : record.sandboxName;
  if (sandboxName) {
    // Respond first: stopping the VM ends the request that is calling us.
    deps.later(async () => {
      try {
        const { activeCpuMs } = await deps.stop(sandboxName);
        const stopped: Partial<RefreshRunRecord> & { runId: string } = {
          runId,
          stoppedAt: (deps.now?.() ?? new Date()).toISOString(),
        };
        if (activeCpuMs !== null) {
          stopped.activeCpuMs = activeCpuMs;
        }
        await stores.runs.save(stopped);
      } catch (error) {
        console.error(`Refresh ${runId}: sandbox stop failed`, error);
      }
    });
  }
  return buildJson({ ok: true, stopping: Boolean(sandboxName) });
}
