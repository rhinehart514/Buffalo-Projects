// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  acquireLease,
  decideAcquire,
  decideRelease,
  holdsLease,
  DEFAULT_LEASE_TTL_MS,
  refreshFailureAlertText,
  releaseLease,
  type LeaseState,
  type LeaseStore,
} from "./refreshRunner";

const now = new Date("2026-10-19T11:17:00Z");
const minutes = (n: number) => new Date(now.getTime() + n * 60_000);

function memoryLeaseStore(initial: LeaseState | null = null): LeaseStore & {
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

describe("decideAcquire", () => {
  const request = { runId: "mac-a", runner: "mac" as const, now };

  it("takes a free lease with an expiry", () => {
    const decision = decideAcquire(null, request);
    expect(decision).toMatchObject({ ok: true, abandoned: null });
    if (!decision.ok) {
      throw new Error("expected ok");
    }
    expect(decision.next.holder).toBe("mac-a");
    expect(decision.next.holderRunner).toBe("mac");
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
    holderRunner: "mac",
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
    expect(failed?.expiresAt).toBeNull();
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
    const [first, second] = await Promise.all([
      acquireLease(store, { runId: "mac-1", runner: "mac", now }),
      acquireLease(store, { runId: "mac-2", runner: "mac", now }),
    ]);
    expect([first.ok, second.ok].filter(Boolean)).toHaveLength(1);
    expect(store.state()?.holder).toMatch(/^mac-[12]$/);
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
    expect(store.state()?.holder).toBeNull();
    const again = await acquireLease(store, {
      runId: "refresh-b",
      runner: "mac",
      now: minutes(60),
    });
    expect(again).toMatchObject({ ok: false, reason: "recent-success" });
  });
});

describe("the Mac and the server", () => {
  it("never both hold the lease, and a run that lost it may not publish", async () => {
    const store = memoryLeaseStore();
    await acquireLease(store, { runId: "cloud-1", runner: "cloud", now });
    expect(
      await acquireLease(store, {
        runId: "mac-1",
        runner: "mac",
        now: minutes(100),
        force: true,
      }),
    ).toMatchObject({ ok: false, reason: "busy" });
    expect(holdsLease(store.state(), "cloud-1", minutes(100))).toBe(true);
    expect(holdsLease(store.state(), "mac-1", minutes(100))).toBe(false);
    expect(holdsLease(store.state(), "cloud-1", minutes(181))).toBe(false);
  });
});

describe("refreshFailureAlertText", () => {
  it("names the run, the reason, and where the record lives", () => {
    const text = refreshFailureAlertText({
      runId: "refresh-a",
      runner: "mac",
      status: "failure",
      summary: "jobs failure, events success, changed 0, live skipped",
      logTail: "error: boom",
    });
    expect(text).toContain("refresh-a on mac ended with failure");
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

  it("says failing unit tests stopped the publish, with their output", () => {
    const text = refreshFailureAlertText({
      runId: "mac-2",
      runner: "mac",
      status: "failure",
      summary: "unit tests failed on today's data; nothing published",
      testFailure: "FAIL src/queries/jobCollections.test.ts",
    });
    expect(text).toContain("mac-2 on mac ended with failure");
    expect(text).toContain("Production keeps serving the last published");
    expect(text).toContain("nothing was published");
    expect(text).toContain("FAIL src/queries/jobCollections.test.ts");
  });
});
