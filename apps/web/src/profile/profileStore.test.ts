import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ProfileRead } from "./profileApi";
import {
  createProfileStore,
  profileStoreFor,
  RELOAD_AFTER_MS,
  RETRY_AFTER_MS,
  STALE_MS,
} from "./profileStore";

import { ClientRequestError } from "@/lib/http/clientRequest";
import { NO_PAPERS } from "@/papers/contracts";
import { NO_WANTS } from "@/wants/contracts";

function read(emails = true): ProfileRead {
  return {
    team: null,
    state: null,
    checks: [],
    handoffs: [],
    exchanges: [],
    wants: NO_WANTS,
    papers: NO_PAPERS,
    roles: [],
    skillMatches: [],
    events: [],
    emails,
  };
}

/** An api whose reads are the ones the test lets through. */
function apiWith(reads: (() => Promise<ProfileRead>)[]) {
  const calls = { count: 0 };
  const api: ProfileReader = {
    read: () => {
      const next = reads[Math.min(calls.count, reads.length - 1)];
      calls.count += 1;
      return next ? next() : Promise.reject(new Error("no read"));
    },
  };
  return { api, calls };
}

describe("profile store", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("reads once however many screens ask, and never again for a view switch", async () => {
    const { api, calls } = apiWith([() => Promise.resolve(read())]);
    const store = createProfileStore(api);
    store.ensure();
    store.ensure();
    await vi.advanceTimersByTimeAsync(0);
    expect(store.getSnapshot().status).toBe("ready");
    // Another screen mounts: it finds the read and asks for nothing.
    store.ensure();
    store.ensure();
    await vi.advanceTimersByTimeAsync(0);
    expect(calls.count).toBe(1);
  });

  it("folds writes that land together into one read", async () => {
    const { api, calls } = apiWith([() => Promise.resolve(read())]);
    const store = createProfileStore(api);
    store.ensure();
    await vi.advanceTimersByTimeAsync(0);
    store.invalidate();
    store.invalidate();
    store.invalidate();
    await vi.advanceTimersByTimeAsync(RELOAD_AFTER_MS + 1);
    expect(calls.count).toBe(2);
  });

  it("reads again after a write that landed while a read was on its way", async () => {
    let finish: (value: ProfileRead) => void = () => undefined;
    const slow = new Promise<ProfileRead>((resolve) => {
      finish = resolve;
    });
    const { api, calls } = apiWith([
      () => slow,
      () => Promise.resolve(read(false)),
    ]);
    const store = createProfileStore(api);
    store.ensure();
    store.refresh();
    expect(calls.count).toBe(1);
    finish(read());
    await vi.advanceTimersByTimeAsync(0);
    expect(calls.count).toBe(2);
    const now = store.getSnapshot();
    expect(now.status === "ready" && now.read.emails).toBe(false);
  });

  it("reads on return to the tab only when the last read is old", async () => {
    const { api, calls } = apiWith([() => Promise.resolve(read())]);
    const store = createProfileStore(api);
    store.ensure();
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(STALE_MS - 1_000);
    store.refreshIfStale();
    expect(calls.count).toBe(1);
    await vi.advanceTimersByTimeAsync(2_000);
    store.refreshIfStale();
    await vi.advanceTimersByTimeAsync(0);
    expect(calls.count).toBe(2);
  });

  it("keeps the last good read when a refresh fails, says so, and retries with backoff", async () => {
    const limited = () =>
      Promise.reject(new ClientRequestError("Too many requests", 429));
    const { api, calls } = apiWith([
      () => Promise.resolve(read()),
      limited,
      limited,
      () => Promise.resolve(read(false)),
    ]);
    const store = createProfileStore(api);
    store.ensure();
    await vi.advanceTimersByTimeAsync(0);
    store.refresh();
    await vi.advanceTimersByTimeAsync(0);
    const failed = store.getSnapshot();
    expect(failed.status).toBe("ready");
    expect(failed.problem).toBe("Too many reads just now.");
    // The first retry waits, the second waits longer.
    await vi.advanceTimersByTimeAsync(RETRY_AFTER_MS[0]! - 1);
    expect(calls.count).toBe(2);
    await vi.advanceTimersByTimeAsync(2);
    expect(calls.count).toBe(3);
    await vi.advanceTimersByTimeAsync(RETRY_AFTER_MS[1]! + 1);
    expect(calls.count).toBe(4);
    const healed = store.getSnapshot();
    expect(healed.status === "ready" && healed.read.emails).toBe(false);
    expect(healed.problem).toBeNull();
  });

  it("stops retrying after the last wait, and a person can still ask", async () => {
    const down = () => Promise.reject(new Error("down"));
    const { api, calls } = apiWith([down]);
    const store = createProfileStore(api);
    store.ensure();
    await vi.advanceTimersByTimeAsync(0);
    expect(store.getSnapshot().status).toBe("error");
    for (const wait of RETRY_AFTER_MS) {
      await vi.advanceTimersByTimeAsync(wait + 1);
    }
    const spent = calls.count;
    expect(spent).toBe(1 + RETRY_AFTER_MS.length);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(calls.count).toBe(spent);
    store.refresh();
    await vi.advanceTimersByTimeAsync(0);
    expect(calls.count).toBe(spent + 1);
  });

  it("does not retry an account with no profile", async () => {
    const { api, calls } = apiWith([
      () => Promise.reject(new ClientRequestError("Sign in", 401)),
    ]);
    const store = createProfileStore(api);
    store.ensure();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(store.getSnapshot().status).toBe("no-profile");
    expect(calls.count).toBe(1);
  });

  it("shows a change at once", async () => {
    const { api } = apiWith([() => Promise.resolve(read())]);
    const store = createProfileStore(api);
    store.ensure();
    await vi.advanceTimersByTimeAsync(0);
    store.change((current) => ({ ...current, emails: false }));
    const now = store.getSnapshot();
    expect(now.status === "ready" && now.read.emails).toBe(false);
  });

  it("never hands one person's read to the next", () => {
    const { api } = apiWith([() => Promise.resolve(read())]);
    const first = profileStoreFor(api, "a");
    expect(profileStoreFor(api, "a")).toBe(first);
    expect(profileStoreFor(api, "b")).not.toBe(first);
  });
});
