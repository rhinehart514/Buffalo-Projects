// @vitest-environment node
import { describe, expect, it } from "vitest";

import { acquireLease, configuredRunner, decideAcquire, decideRelease, DEFAULT_LEASE_TTL_MS, leaseBusy, memoryLeaseStore, recordScheduleOwner, refreshFailureAlertText, releaseLease, type LeaseState } from "./refreshRunner";
import { cronAuthorized } from "@/lib/http/cronAuth";

const now = new Date("2026-10-19T11:17:00Z");
const minutes = (n: number) => new Date(now.getTime() + n * 60_000);

describe("configuredRunner (the kill switch)", () => {
  it("keeps the Mac in charge unless the value is exactly sandbox", () => {
    expect(configuredRunner(undefined)).toBe("mac");
    expect(configuredRunner("")).toBe("mac");
    expect(configuredRunner("mac")).toBe("mac");
    expect(configuredRunner("sandbx")).toBe("mac");
    expect(configuredRunner("sandbox")).toBe("sandbox");
    expect(configuredRunner(" Sandbox ")).toBe("sandbox");
  });
});

describe("decideAcquire", () => {
  const request = { runId: "refresh-a", runner: "sandbox" as const, now };

  it("takes a free lease with an expiry", () => {
    const decision = decideAcquire(null, request);
    expect(decision).toMatchObject({ ok: true, abandoned: null });
    if (!decision.ok) {
      throw new Error("expected ok");
    }
    expect(decision.next.holder).toBe("refresh-a");
    expect(decision.next.holderRunner).toBe("sandbox");
    expect(Date.parse(decision.next.expiresAt ?? "")).toBe(
      now.getTime() + DEFAULT_LEASE_TTL_MS,
    );
  });

  it("refuses while another run holds an unexpired lease, even when forced", () => {
    const held: LeaseState = {
      holder: "mac-1",
      holderRunner: "mac",
      expiresAt: minutes(30).toISOString(),
    };
    expect(decideAcquire(held, request)).toMatchObject({
      ok: false,
      reason: "busy",
    });
    expect(decideAcquire(held, { ...request, force: true })).toMatchObject({
      ok: false,
      reason: "busy",
    });
  });

  it("takes over an expired lease and reports the abandoned run", () => {
    const stale: LeaseState = {
      holder: "mac-1",
      holderRunner: "mac",
      expiresAt: minutes(-1).toISOString(),
    };
    expect(decideAcquire(stale, request)).toMatchObject({
      ok: true,
      abandoned: { runId: "mac-1", runner: "mac" },
    });
  });

  it("stands down when production scheduled the other runner recently", () => {
    const state: LeaseState = {
      scheduledRunner: "sandbox",
      scheduledAt: minutes(-60 * 24).toISOString(),
    };
    const mac = { runId: "mac-2", runner: "mac" as const, now };
    expect(decideAcquire(state, mac)).toMatchObject({
      ok: false,
      reason: "other-runner",
    });
    expect(decideAcquire(state, { ...mac, force: true }).ok).toBe(true);
    // The cron stopped recording for two days: the Mac takes over again.
    const stale = { ...state, scheduledAt: minutes(-60 * 49).toISOString() };
    expect(decideAcquire(stale, mac).ok).toBe(true);
  });

  it("stops a second push after a recent success, but not after a failure", () => {
    const succeeded: LeaseState = {
      lastSuccessAt: minutes(-60).toISOString(),
      lastRunId: "mac-1",
    };
    expect(decideAcquire(succeeded, request)).toMatchObject({
      ok: false,
      reason: "recent-success",
    });
    expect(decideAcquire(succeeded, { ...request, force: true }).ok).toBe(true);
    const failed: LeaseState = {
      lastStatus: "failure",
      lastFinishedAt: minutes(-60).toISOString(),
      lastSuccessAt: minutes(-60 * 25).toISOString(),
    };
    expect(decideAcquire(failed, request).ok).toBe(true);
  });
});

describe("decideRelease", () => {
  const held: LeaseState = {
    holder: "refresh-a",
    holderRunner: "sandbox",
    expiresAt: minutes(60).toISOString(),
    lastSuccessAt: "2026-10-18T11:40:00.000Z",
  };

  it("lets only the holder release", () => {
    expect(
      decideRelease(held, { runId: "other", status: "success", now }),
    ).toBeNull();
    expect(
      decideRelease(null, { runId: "refresh-a", status: "success", now }),
    ).toBeNull();
  });

  it("records success time only on success", () => {
    const ok = decideRelease(held, {
      runId: "refresh-a",
      status: "success",
      now,
    });
    expect(ok).toMatchObject({
      holder: null,
      lastStatus: "success",
      lastSuccessAt: now.toISOString(),
    });
    const failed = decideRelease(held, {
      runId: "refresh-a",
      status: "failure",
      now,
    });
    expect(failed).toMatchObject({
      holder: null,
      lastStatus: "failure",
      lastSuccessAt: "2026-10-18T11:40:00.000Z",
    });
    expect(leaseBusy(failed, now)).toBe(false);
  });

  it("does not count a --no-push run as today's refresh", () => {
    const dry = decideRelease(held, {
      runId: "refresh-a",
      status: "success",
      now,
      published: false,
    });
    expect(dry?.lastSuccessAt).toBe("2026-10-18T11:40:00.000Z");
  });
});

describe("lease store", () => {
  it("lets exactly one of two simultaneous runs in", async () => {
    const store = memoryLeaseStore();
    const [mac, sandbox] = await Promise.all([
      acquireLease(store, { runId: "mac-1", runner: "mac", now }),
      acquireLease(store, { runId: "refresh-a", runner: "sandbox", now }),
    ]);
    expect([mac.ok, sandbox.ok].filter(Boolean)).toHaveLength(1);
    expect(leaseBusy(store.state(), now)).toBe(true);
  });

  it("frees the lease on release and blocks a same-morning rerun", async () => {
    const store = memoryLeaseStore();
    await acquireLease(store, { runId: "mac-1", runner: "mac", now });
    expect(
      await releaseLease(store, {
        runId: "someone-else",
        status: "success",
        now,
      }),
    ).toBe(false);
    expect(
      await releaseLease(store, { runId: "mac-1", status: "success", now }),
    ).toBe(true);
    expect(leaseBusy(store.state(), minutes(1))).toBe(false);
    const again = await acquireLease(store, {
      runId: "refresh-b",
      runner: "mac",
      now: minutes(60),
    });
    expect(again).toMatchObject({ ok: false, reason: "recent-success" });
  });

  it("records the schedule owner without disturbing a held lease", async () => {
    const store = memoryLeaseStore();
    await acquireLease(store, { runId: "mac-1", runner: "mac", now });
    await recordScheduleOwner(store, "sandbox", now);
    expect(store.state()).toMatchObject({
      holder: "mac-1",
      scheduledRunner: "sandbox",
    });
  });
});

describe("cronAuthorized", () => {
  const request = (authorization?: string) =>
    new Request("https://buffaloprojects.com/api/cron/refresh", {
      headers: authorization ? { Authorization: authorization } : {},
    });

  it("requires the exact bearer secret", () => {
    expect(cronAuthorized(request("Bearer s3cret"), "s3cret")).toBe(true);
    expect(cronAuthorized(request(), "s3cret")).toBe(false);
    expect(cronAuthorized(request("Bearer s3cres"), "s3cret")).toBe(false);
    expect(cronAuthorized(request("bearer s3cret"), "s3cret")).toBe(false);
    expect(cronAuthorized(request("Bearer "), "")).toBe(false);
    expect(cronAuthorized(request("Bearer s3cret"), "")).toBe(false);
  });
});

describe("refreshFailureAlertText", () => {
  it("names the run, the reason, and where the record lives", () => {
    const text = refreshFailureAlertText({
      runId: "refresh-a",
      runner: "sandbox",
      status: "failure",
      summary: "jobs failure, events success, changed 0, live skipped",
      logTail: "error: boom",
    });
    expect(text).toContain("refresh-a on sandbox ended with failure");
    expect(text).toContain("refreshRuns/refresh-a");
    expect(text).toContain("error: boom");
    expect(text).toContain("Production keeps serving the last published");
  });

  it("names a failed source and says the other one was still published", () => {
    const text = refreshFailureAlertText({
      runId: "mac-1",
      runner: "mac",
      status: "failure",
      summary: "jobs failure, events success, changed 1, live success",
      failedSources: ["jobs"],
      publishedOthers: true,
      failureDetail: "== jobs refresh output\nError: Greenhouse 503",
      logTail: "== Done",
    });
    expect(text).toContain("Failed sources: jobs");
    expect(text).toContain(
      "the other source's new snapshot was published, and jobs keeps serving its last published snapshot",
    );
    expect(text).not.toContain("Production keeps serving the last published");
    expect(text.indexOf("Greenhouse 503")).toBeLessThan(
      text.indexOf("Last log lines"),
    );
  });

  it("says a run that published had unit tests fail on the day's data", () => {
    const text = refreshFailureAlertText({
      runId: "mac-2",
      runner: "mac",
      status: "success",
      summary:
        "jobs success, events success, tests failure, changed 1, live success",
      testFailure: "FAIL src/queries/jobCollections.test.ts",
    });
    expect(text).toContain("mac-2 on mac published");
    expect(text).toContain("Publishing wasn't blocked");
    expect(text).toContain("FAIL src/queries/jobCollections.test.ts");
    expect(text).not.toContain("Production keeps serving the last published");
  });
});
