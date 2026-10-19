// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import {
  handleRefreshComplete,
  handleRefreshCron,
  type RefreshCronDependencies,
} from "./refreshCron";
import {
  hashCallbackToken,
  memoryLeaseStore,
  type LeaseState,
  type RefreshRunRecord,
} from "./refreshRunner";
import type { RefreshStores, RunStore } from "./refreshRunnerStore";
import type { SandboxPlan } from "./refreshSandbox";

const now = new Date("2026-10-19T11:17:00Z");

function memoryRuns(): RunStore & { all: Map<string, RefreshRunRecord> } {
  const all = new Map<string, RefreshRunRecord>();
  return {
    all,
    get: async (runId) => all.get(runId) ?? null,
    save: async (record) => {
      const previous = all.get(record.runId);
      all.set(record.runId, {
        runner: "sandbox",
        status: "launched",
        ...previous,
        ...record,
      });
    },
  };
}

function harness(
  initial: LeaseState | null = null,
  env: Record<string, string> = {},
) {
  const lease = memoryLeaseStore(initial);
  const runs = memoryRuns();
  const stores: RefreshStores = {
    lease,
    runs,
    peekLease: async () => lease.state(),
  };
  const plans: SandboxPlan[] = [];
  const launch = vi.fn(async (plan: SandboxPlan) => {
    plans.push(plan);
    return { sandboxName: plan.name, commandId: "cmd_1" };
  });
  const alert = vi.fn(async (_record: RefreshRunRecord) => true);
  const deps: RefreshCronDependencies = {
    env: {
      CRON_SECRET: "cron-secret",
      REFRESH_RUNNER: "sandbox",
      REFRESH_GITHUB_TOKEN: "github_pat_x",
      FIREBASE_SERVICE_ACCOUNT_BASE64: "e30=",
      TYPESAFE_API_KEY: "ts",
      VERCEL_PROJECT_PRODUCTION_URL: "buffaloprojects.com",
      ...env,
    },
    now: () => now,
    stores: async () => stores,
    launch,
    alert,
  };
  const cron = (authorization?: string) =>
    handleRefreshCron(
      new Request("https://buffaloprojects.com/api/cron/refresh", {
        headers: authorization ? { Authorization: authorization } : {},
      }),
      deps,
    );
  return { lease, runs, plans, launch, alert, cron, deps };
}

describe("/api/cron/refresh", () => {
  it("requires the exact cron bearer secret and touches nothing otherwise", async () => {
    const h = harness();
    expect((await h.cron()).status).toBe(401);
    expect((await h.cron("Bearer wrong")).status).toBe(401);
    expect((await h.cron("Bearer cron-secrex")).status).toBe(401);
    const unset = harness(null, { CRON_SECRET: "" });
    expect((await unset.cron("Bearer ")).status).toBe(401);
    expect(h.launch).not.toHaveBeenCalled();
    expect(h.lease.state()).toBeNull();
  });

  it("only records the Mac as schedule owner when the switch says mac", async () => {
    const h = harness(null, { REFRESH_RUNNER: "mac" });
    const response = await h.cron("Bearer cron-secret");
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      runner: "mac",
      launched: false,
    });
    expect(h.launch).not.toHaveBeenCalled();
    expect(h.lease.state()).toMatchObject({ scheduledRunner: "mac" });
  });

  it("launches a sandbox and records the run with a hashed callback token", async () => {
    const h = harness();
    const response = await h.cron("Bearer cron-secret");
    expect(response.status).toBe(202);
    const body: { runId: string } = await response.json();
    expect(body.runId).toMatch(/^refresh-20261019-1117-[0-9a-f]{6}$/);
    expect(h.lease.state()).toMatchObject({ scheduledRunner: "sandbox" });
    const plan = h.plans[0];
    expect(plan?.env["REFRESH_CALLBACK_URL"]).toBe(
      "https://buffaloprojects.com/api/cron/refresh/complete",
    );
    const record = h.runs.all.get(body.runId);
    expect(record).toMatchObject({
      status: "launched",
      sandboxName: body.runId,
    });
    expect(record?.callbackTokenHash).toBe(
      hashCallbackToken(plan?.env["REFRESH_CALLBACK_TOKEN"] ?? ""),
    );
    expect(record?.callbackTokenHash).not.toBe(
      plan?.env["REFRESH_CALLBACK_TOKEN"],
    );
  });

  it("does not start a second sandbox while a run holds the lease", async () => {
    const h = harness({
      holder: "mac-1",
      holderRunner: "mac",
      expiresAt: new Date(now.getTime() + 60_000).toISOString(),
    });
    const response = await h.cron("Bearer cron-secret");
    await expect(response.json()).resolves.toMatchObject({
      launched: false,
      reason: "busy",
    });
    expect(h.launch).not.toHaveBeenCalled();
  });

  it("alerts instead of launching when a required secret is missing", async () => {
    const h = harness(null, { REFRESH_GITHUB_TOKEN: "" });
    expect((await h.cron("Bearer cron-secret")).status).toBe(503);
    expect(h.launch).not.toHaveBeenCalled();
    expect(h.alert).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "failure",
        reason: expect.stringContaining("REFRESH_GITHUB_TOKEN"),
      }),
    );
  });

  it("records and alerts a failed launch", async () => {
    const h = harness();
    h.launch.mockRejectedValueOnce(new Error("quota"));
    expect((await h.cron("Bearer cron-secret")).status).toBe(502);
    expect(h.alert).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "failure",
        reason: "Sandbox launch failed: quota",
      }),
    );
  });
});

describe("/api/cron/refresh/complete", () => {
  const runId = "refresh-20261019-1117-abc123";

  function completeHarness() {
    const runs = memoryRuns();
    runs.all.set(runId, {
      runId,
      runner: "sandbox",
      status: "success",
      sandboxName: runId,
      callbackTokenHash: hashCallbackToken("one-time"),
    });
    const later: Array<() => Promise<void>> = [];
    const stop = vi.fn(async (_name: string) => ({ activeCpuMs: 1234 }));
    const callback = (body: string) =>
      handleRefreshComplete(
        new Request("https://buffaloprojects.com/api/cron/refresh/complete", {
          method: "POST",
          body,
        }),
        {
          now: () => now,
          stores: async () => ({ runs }),
          stop,
          later: (task) => {
            later.push(task);
          },
        },
      );
    return { runs, later, stop, callback };
  }

  it("rejects a wrong token, an unknown run, or a malformed body", async () => {
    const h = completeHarness();
    expect(
      (await h.callback(JSON.stringify({ runId, token: "guess" }))).status,
    ).toBe(401);
    expect(
      (
        await h.callback(
          JSON.stringify({ runId: "refresh-other", token: "one-time" }),
        )
      ).status,
    ).toBe(401);
    expect(
      (await h.callback(JSON.stringify({ runId: "../x", token: "one-time" })))
        .status,
    ).toBe(401);
    expect((await h.callback(JSON.stringify(null))).status).toBe(401);
    expect(h.later).toHaveLength(0);
  });

  it("stops the sandbox after responding and records its CPU time", async () => {
    const h = completeHarness();
    const response = await h.callback(
      JSON.stringify({ runId, token: "one-time" }),
    );
    expect(response.status).toBe(200);
    expect(h.stop).not.toHaveBeenCalled();
    await Promise.all(h.later.map((task) => task()));
    expect(h.stop).toHaveBeenCalledWith(runId);
    expect(h.runs.all.get(runId)).toMatchObject({
      activeCpuMs: 1234,
      stoppedAt: now.toISOString(),
    });
  });
});
